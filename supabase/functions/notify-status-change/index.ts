import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface NotifyRequest {
  order_id: string;
  new_status: string;
  actual_delivery_date?: string;
}

function base64EncodeUTF8(str: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);
  return btoa(Array.from(bytes, b => String.fromCodePoint(b)).join(''));
}

function encodeHeaderValue(value: string): string {
  return `=?UTF-8?B?${base64EncodeUTF8(value)}?=`;
}

async function sendSimpleEmail(
  smtpHost: string, smtpPort: string, smtpUser: string, smtpPass: string,
  to: string, subject: string, body: string
): Promise<void> {
  const isSSL = smtpPort === '465';
  const boundary = `----=_Part_${Date.now()}`;
  const encodedSubject = encodeHeaderValue(subject);
  const encodedBody = base64EncodeUTF8(body);

  const emailContent = [
    `From: ${smtpUser}`,
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    `Content-Type: text/plain; charset=utf-8`,
    `Content-Transfer-Encoding: base64`,
    '',
    encodedBody,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let conn: Deno.TcpConn | Deno.TlsConn = isSSL
    ? await Deno.connectTls({ hostname: smtpHost, port: parseInt(smtpPort) })
    : await Deno.connect({ hostname: smtpHost, port: parseInt(smtpPort) });

  const read = async () => {
    const buf = new Uint8Array(4096);
    const n = await conn.read(buf);
    return decoder.decode(buf.subarray(0, n ?? 0));
  };
  const write = async (s: string) => conn.write(encoder.encode(s + '\r\n'));

  try {
    await read(); // greeting
    await write(`EHLO ${smtpHost}`); await read();

    if (!isSSL && smtpPort === '587') {
      await write('STARTTLS'); await read();
      conn = await Deno.startTls(conn as Deno.Conn, { hostname: smtpHost });
      await write(`EHLO ${smtpHost}`); await read();
    }

    await write('AUTH LOGIN'); await read();
    await write(base64EncodeUTF8(smtpUser)); await read();
    await write(base64EncodeUTF8(smtpPass));
    const authResp = await read();
    if (!authResp.startsWith('235')) throw new Error('SMTP auth failed: ' + authResp);

    await write(`MAIL FROM:<${smtpUser}>`); await read();
    await write(`RCPT TO:<${to}>`); await read();
    await write('DATA'); await read();
    await write(emailContent);
    await write('.');
    const sendResp = await read();
    if (!sendResp.startsWith('250')) throw new Error('Email send failed: ' + sendResp);
    await write('QUIT'); await read();
  } finally {
    try { conn.close(); } catch { /* ignore */ }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No Authorization header');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Verify caller is logistics or admin
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) throw new Error('Unauthorized');

    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (!profile || !['admin', 'logistics'].includes(profile.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body: NotifyRequest = await req.json();
    const { order_id, new_status, actual_delivery_date } = body;

    if (!order_id || !new_status) throw new Error('Missing order_id or new_status');

    // Only send email for 'Доставена'
    if (new_status !== 'Доставена') {
      return new Response(JSON.stringify({ ok: true, sent: false }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch order details
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('email, applicant_full_name, project_name_or_number, direction, desired_date')
      .eq('id', order_id)
      .single();

    if (orderErr || !order) throw new Error('Order not found');

    // Fetch SMTP settings
    const { data: smtp } = await supabase
      .from('smtp_settings')
      .select('host, port, username, password')
      .single();

    if (!smtp) throw new Error('SMTP settings not configured');

    const deliveryDateStr = actual_delivery_date
      ? new Date(actual_delivery_date).toLocaleDateString('bg-BG')
      : new Date().toLocaleDateString('bg-BG');

    const subject = `Вашата заявка е доставена — ${order.project_name_or_number || order_id.slice(0, 8)}`;
    const emailBody = `Уважаеми ${order.applicant_full_name},

Уведомяваме Ви, че Вашата заявка за обект "${order.project_name_or_number || '—'}" (Направление: ${order.direction || '—'}) е доставена на ${deliveryDateStr}.

Ако имате въпроси, моля свържете се с нас.

С уважение,
Логистичен екип — Rai Commerce Construction`;

    await sendSimpleEmail(
      smtp.host, smtp.port, smtp.username, smtp.password,
      order.email, subject, emailBody
    );

    return new Response(JSON.stringify({ ok: true, sent: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err: any) {
    console.error('notify-status-change error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
