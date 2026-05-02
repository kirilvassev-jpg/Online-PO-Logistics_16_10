import { createClient } from 'jsr:@supabase/supabase-js@2';
import * as XLSX from 'npm:xlsx@0.18.5';

const RECIPIENT_EMAIL = 'orders_logistics@raicommerce.bg';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface OrderItem {
  code: string;
  name: string;
  unit: string;
  quantity: number;
  notes?: string;
}

interface OrderRequest {
  companyName: string;
  email: string;
  phone: string;
  direction: string;
  applicantFullName: string;
  applicantPosition: string;
  technicalContact: string;
  receivingContact: string;
  projectNameOrNumber: string;
  requestType: 'delivery' | 'quote';
  desiredDate: string;
  deliveryAddress: string;
  additionalNotes: string;
  items: OrderItem[];
}

function base64EncodeUTF8(str: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);

  const binString = Array.from(bytes, (byte) =>
    String.fromCodePoint(byte),
  ).join("");

  return btoa(binString);
}

function encodeHeaderValue(value: string): string {
  return `=?UTF-8?B?${base64EncodeUTF8(value)}?=`;
}

function encodeFilename(filename: string): string {
  return `=?UTF-8?B?${base64EncodeUTF8(filename)}?=`;
}

async function sendEmailViaSMTP(
  smtpHost: string,
  smtpPort: string,
  smtpUser: string,
  smtpPass: string,
  to: string,
  subject: string,
  text: string,
  attachmentBase64: string,
  attachmentName: string
): Promise<void> {
  const isSSL = smtpPort === '465';
  const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36)}`;

  console.log('[SMTP] Encoding email components...');
  const encodedSubject = encodeHeaderValue(subject);
  console.log('[SMTP] Subject encoded');
  const encodedFilename = encodeFilename(attachmentName);
  console.log('[SMTP] Filename encoded:', attachmentName);
  const encodedBody = base64EncodeUTF8(text);
  console.log('[SMTP] Body encoded, length:', encodedBody.length);

  const emailContent = [
    `From: ${smtpUser}`,
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; charset=utf-8; boundary="${boundary}"`,
    `Content-Transfer-Encoding: 8bit`,
    '',
    `--${boundary}`,
    `Content-Type: text/plain; charset=utf-8`,
    `Content-Transfer-Encoding: base64`,
    '',
    encodedBody,
    '',
    `--${boundary}`,
    `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; name="${encodedFilename}"`,
    `Content-Transfer-Encoding: base64`,
    `Content-Disposition: attachment; filename="${encodedFilename}"`,
    '',
    attachmentBase64,
    '',
    `--${boundary}--`
  ].join('\r\n');

  console.log('[SMTP] Email content size:', emailContent.length, 'bytes');
  console.log('[SMTP] Attachment size:', attachmentBase64.length, 'bytes');

  console.log('[SMTP] === AUTHENTICATION CREDENTIALS ===');
  console.log('[SMTP] SMTP User (plain):', smtpUser);
  console.log('[SMTP] SMTP Pass (first 3 chars):', smtpPass.substring(0, 3) + '***');
  console.log('[SMTP] SMTP Pass length:', smtpPass.length);

  const username = base64EncodeUTF8(smtpUser);
  const password = base64EncodeUTF8(smtpPass);

  console.log('[SMTP] Username (base64 length):', username.length);
  console.log('[SMTP] Password (base64 length):', password.length);
  console.log('[SMTP] =====================================');

  console.log('[SMTP] Connecting to', smtpHost + ':' + smtpPort, 'SSL:', isSSL);

  let conn: Deno.TcpConn | Deno.TlsConn = isSSL
    ? await Deno.connectTls({ hostname: smtpHost, port: parseInt(smtpPort) })
    : await Deno.connect({ hostname: smtpHost, port: parseInt(smtpPort) });

  console.log('[SMTP] Connected successfully');

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  async function read(): Promise<string> {
    const buffer = new Uint8Array(4096);
    const n = await conn.read(buffer);
    if (n === null) {
      throw new Error('Connection closed by server');
    }
    const response = decoder.decode(buffer.subarray(0, n));
    console.log('[SMTP] <-', response.trim());
    return response;
  }

  async function write(data: string): Promise<void> {
    const isDataContent = data.length > 100;
    console.log('[SMTP] ->', isDataContent ? data.substring(0, 100) + '... (' + data.length + ' bytes)' : data.trim());
    await conn.write(encoder.encode(data + '\r\n'));
  }

  let emailSent = false;

  try {
    console.log('[SMTP] Starting SMTP handshake...');
    const greeting = await read();
    if (!greeting.startsWith('220')) {
      throw new Error('Invalid SMTP greeting: ' + greeting);
    }

    await write(`EHLO ${smtpHost}`);
    const ehloResponse = await read();
    console.log('[SMTP] EHLO response received');

    if (!isSSL && smtpPort === '587') {
      console.log('[SMTP] Initiating STARTTLS...');
      await write('STARTTLS');
      const startTlsResponse = await read();

      if (!startTlsResponse.startsWith('220')) {
        throw new Error('STARTTLS failed: ' + startTlsResponse);
      }

      console.log('[SMTP] Upgrading connection to TLS...');
      const tlsConn = await Deno.startTls(conn as Deno.Conn, { hostname: smtpHost });
      conn = tlsConn;
      console.log('[SMTP] TLS connection established successfully');

      await write(`EHLO ${smtpHost}`);
      await read();
      console.log('[SMTP] TLS EHLO completed');
    }

    console.log('[SMTP] Starting authentication...');
    await write('AUTH LOGIN');
    const authLoginResponse = await read();
    console.log('[SMTP] AUTH LOGIN response:', authLoginResponse.trim());

    await write(username);
    const usernameResponse = await read();
    console.log('[SMTP] Username response:', usernameResponse.trim());

    await write(password);
    const authResponse = await read();
    console.log('[SMTP] Password response:', authResponse.trim());

    if (!authResponse.startsWith('235')) {
      console.error('[SMTP] ❌ AUTHENTICATION FAILED');
      console.error('[SMTP] Expected: 235 (Authentication successful)');
      console.error('[SMTP] Received:', authResponse.trim());
      console.error('[SMTP] Common causes:');
      console.error('[SMTP]   - Wrong username or password');
      console.error('[SMTP]   - SMTP AUTH disabled on server');
      console.error('[SMTP]   - Account locked or suspended');
      console.error('[SMTP]   - Requires app-specific password');
      throw new Error('Authentication failed: ' + authResponse);
    }
    console.log('[SMTP] ✅ Authentication successful');

    console.log('[SMTP] Setting sender...');
    await write(`MAIL FROM:<${smtpUser}>`);
    const mailFromResponse = await read();
    if (!mailFromResponse.startsWith('250')) {
      throw new Error('MAIL FROM failed: ' + mailFromResponse);
    }

    console.log('[SMTP] Setting recipient...');
    await write(`RCPT TO:<${to}>`);
    const rcptToResponse = await read();
    if (!rcptToResponse.startsWith('250')) {
      throw new Error('RCPT TO failed: ' + rcptToResponse);
    }

    console.log('[SMTP] Starting DATA command...');
    await write('DATA');
    const dataResponse = await read();
    if (!dataResponse.startsWith('354')) {
      throw new Error('DATA command failed: ' + dataResponse);
    }

    console.log('[SMTP] Sending email content (' + emailContent.length + ' bytes)...');
    await write(emailContent);
    await write('.');
    const sendResponse = await read();

    if (!sendResponse.startsWith('250')) {
      throw new Error('Email send failed: ' + sendResponse);
    }

    console.log('[SMTP] Email sent successfully');
    emailSent = true;

  } catch (error) {
    console.error('[SMTP] Error during email send:', error);
    throw error;
  } finally {
    try {
      if (emailSent) {
        console.log('[SMTP] Sending QUIT command...');
        try {
          await write('QUIT');
          await read();
        } catch (quitError) {
          console.warn('[SMTP] QUIT command failed (non-critical):', quitError);
        }
      }

      console.log('[SMTP] Closing connection...');
      conn.close();
      console.log('[SMTP] Connection closed successfully');
    } catch (e) {
      console.warn('[SMTP] Error during connection cleanup:', e);
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log('=== SEND ORDER EMAIL START ===');
  console.log('Timestamp:', new Date().toISOString());

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No Authorization header');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    console.log('Verifying user authentication...');
    const { data: { user }, error: userError } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({
          error: 'Грешка при автентикация'
        }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('User authenticated:', user.email);

    const orderRequest: OrderRequest = await req.json();

    const companyName = orderRequest.companyName || 'Непозната фирма';
    const email = orderRequest.email || 'no-email@unknown.com';
    const phone = orderRequest.phone || 'Не е посочен';
    const direction = orderRequest.direction || 'Не е посочено';
    const applicantFullName = orderRequest.applicantFullName || 'Не е посочен';
    const applicantPosition = orderRequest.applicantPosition || 'Не е посочена';
    const technicalContact = orderRequest.technicalContact || 'Не е посочен';
    const receivingContact = orderRequest.receivingContact || 'Не е посочен';
    const projectNameOrNumber = orderRequest.projectNameOrNumber || 'Не е посочен';
    const requestType = orderRequest.requestType || 'delivery';
    const desiredDate = orderRequest.desiredDate || 'Не е посочена';
    const deliveryAddress = orderRequest.deliveryAddress || 'Не е посочен';
    const additionalNotes = orderRequest.additionalNotes || '';
    const items = orderRequest.items || [];

    console.log('Received order from:', companyName);
    console.log('Items count:', items.length);

    const orderData = {
      user_id: user.id,
      company_name: companyName,
      email: email,
      phone: phone,
      direction: direction,
      applicant_full_name: applicantFullName,
      applicant_position: applicantPosition,
      technical_contact: technicalContact,
      receiving_contact: receivingContact,
      project_name_or_number: projectNameOrNumber,
      request_type: requestType,
      desired_date: desiredDate,
      delivery_address: deliveryAddress,
      additional_notes: additionalNotes,
      items: items,
      status: 'pending'
    };

    console.log('Saving order to database...');
    const { error: dbError } = await supabaseClient
      .from('orders')
      .insert(orderData);

    if (dbError) {
      console.error('Database error:', dbError);
      throw new Error(`Грешка при запазване на заявката: ${dbError.message}`);
    }

    console.log('Order saved successfully');

    const requestTypeText = requestType === 'delivery'
      ? 'Заявка за доставка'
      : 'Запитване за оферта';

    console.log('Generating Excel file...');

    const orderSheetData = [
      ['ДАННИ НА КЛИЕНТА'],
      [],
      ['Име на фирма/направление:', companyName],
      ['Имейл:', email],
      ['Телефон:', phone],
      [],
      ['ДЕТАЙЛИ НА ЗАЯВКАТА'],
      [],
      ['Направление / Дружество:', direction],
      ['Име и Фамилия на Заявителя:', applicantFullName],
      ['Длъжност на Заявителя:', applicantPosition],
      ['Лице за контакт (Технически въпроси):', technicalContact],
      ['Лице за контакт (При получаване на стоки):', receivingContact],
      ['Наименование на обект / № Възлагане:', projectNameOrNumber],
      ['Вид заявка:', requestTypeText],
      ['Желана дата на доставка:', desiredDate],
      ['Адрес за доставка:', deliveryAddress],
      [],
      ['Допълнителни забележки:', additionalNotes || '-'],
    ];

    const materialsSheetData = [
      ['Код BORA', 'Име', 'Мерна единица', 'Количество', 'Забележка'],
      ...items.map((item) => [
        item.code || '',
        item.name || '',
        item.unit || '',
        item.quantity || 0,
        item.notes || '',
      ]),
    ];

    const workbook = XLSX.utils.book_new();

    const orderSheet = XLSX.utils.aoa_to_sheet(orderSheetData);
    XLSX.utils.book_append_sheet(workbook, orderSheet, 'Заявка');

    const materialsSheet = XLSX.utils.aoa_to_sheet(materialsSheetData);
    XLSX.utils.book_append_sheet(workbook, materialsSheet, 'Материали');

    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const excelBytes = new Uint8Array(excelBuffer);
    const binString = Array.from(excelBytes, (byte) =>
      String.fromCodePoint(byte),
    ).join('');
    const excelBase64 = btoa(binString);

    const safeCompanyName = (companyName || 'Nepoznata_firma').replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');
    const safeApplicantName = (applicantFullName || 'Nepoznat').replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');
    const todayDate = new Date().toISOString().split('T')[0];
    const fileName = `Zaiavka_${safeCompanyName}_${safeApplicantName}_${todayDate}.xlsx`;

    console.log('Excel file generated:', fileName);

    const emailSubject = `НОВА ЗАЯВКА: ${projectNameOrNumber} - ${companyName} - ${requestTypeText}`;

    const emailBody = `
Нова заявка получена от ${companyName}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ДАННИ НА КЛИЕНТА:
Име на фирма/направление: ${companyName}
Имейл: ${email}
Телефон: ${phone}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ДЕТАЙЛИ НА ЗАЯВКАТА:
Направление / Дружество: ${direction}
Име и Фамилия на Заявителя: ${applicantFullName}
Длъжност на Заявителя: ${applicantPosition}
Лице за контакт (Технически въпроси): ${technicalContact}
Лице за контакт (При получаване на стоки): ${receivingContact}
Наименование на обект / № Възлагане: ${projectNameOrNumber}
Вид заявка: ${requestTypeText}
Желана дата на доставка: ${desiredDate}
Адрес за доставка: ${deliveryAddress}
${additionalNotes ? `\nДопълнителни забележки: ${additionalNotes}` : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📎 ПРИКАЧЕН ФАЙЛ:
Пълният списък с материали, количества и бележки е приложен в Excel файла.

Дата на подаване: ${new Date().toLocaleString('bg-BG')}
`;

    console.log('Sending email to:', RECIPIENT_EMAIL);

    console.log('=== LOADING SMTP CONFIGURATION FROM DATABASE ===');

    const { data: smtpSettings, error: smtpError } = await supabaseClient
      .from('smtp_settings')
      .select('*')
      .eq('is_active', true)
      .maybeSingle();

    if (smtpError) {
      console.error('Database error loading SMTP settings:', smtpError);
      throw new Error('Грешка при зареждане на SMTP конфигурация от базата данни');
    }

    if (!smtpSettings) {
      console.error('No active SMTP settings found in database');
      throw new Error('SMTP конфигурацията не е намерена в базата данни. Моля, конфигурирайте SMTP настройките.');
    }

    const smtpHost = smtpSettings.smtp_host;
    const smtpPort = smtpSettings.smtp_port;
    const smtpUser = smtpSettings.smtp_user;
    const smtpPass = smtpSettings.smtp_pass;

    console.log('SMTP settings loaded from database:');
    console.log('  SMTP_HOST:', smtpHost);
    console.log('  SMTP_PORT:', smtpPort);
    console.log('  SMTP_USER:', smtpUser);
    console.log('  SMTP_PASS:', smtpPass ? `SET (length: ${smtpPass.length}, first 3 chars: ${smtpPass.substring(0, 3)}***)` : 'NOT SET');

    if (!smtpHost || !smtpUser || !smtpPass) {
      const missingFields = [];
      if (!smtpHost) missingFields.push('smtp_host');
      if (!smtpUser) missingFields.push('smtp_user');
      if (!smtpPass) missingFields.push('smtp_pass');

      console.error('Missing SMTP fields in database:', missingFields.join(', '));
      throw new Error(`SMTP конфигурацията е непълна: ${missingFields.join(', ')}`);
    }

    console.log('=== SMTP CONFIGURATION ===');
    console.log('Host:', smtpHost);
    console.log('Port:', smtpPort);
    console.log('User:', smtpUser);
    console.log('Password length:', smtpPass.length);
    console.log('SSL Mode:', smtpPort === '465' ? 'YES (Port 465)' : 'NO (Port 587 with STARTTLS)');
    console.log('Recipient:', RECIPIENT_EMAIL);
    console.log('========================');

    try {
      await sendEmailViaSMTP(
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
        RECIPIENT_EMAIL,
        emailSubject,
        emailBody,
        excelBase64,
        fileName
      );

      console.log('Email sent successfully via SMTP');

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Заявката е изпратена успешно!',
          excelFile: excelBase64,
          fileName: fileName
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );

    } catch (emailError: any) {
      console.error('SMTP error:', emailError);
      throw new Error(`Грешка при изпращане на имейл: ${emailError.message || emailError.toString()}`);
    }

  } catch (error: any) {
    console.error('Error:', error);

    return new Response(
      JSON.stringify({
        error: error.message || 'Грешка при изпращане на заявката',
        details: error.toString()
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});