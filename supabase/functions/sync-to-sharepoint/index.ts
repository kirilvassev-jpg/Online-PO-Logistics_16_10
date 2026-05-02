import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface Material {
  codeBora: string;
  name: string;
  unit: string;
  qty: number;
  codeSV?: string;
  nameSV?: string;
}

interface RequestMeta {
  company?: string;
  direction?: string;
  applicantFullName?: string;
  projectNameOrNumber?: string;
  desiredDate?: string;
  deliveryAddress?: string;
}

interface SyncRequest {
  materials: Material[];
  meta?: RequestMeta;
}

async function postToFlow(
  flowUrl: string,
  body: Record<string, string | number>
): Promise<void> {
  const response = await fetch(flowUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Flow request failed: ${response.status} ${error}`);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  console.log('=== SYNC TO SHAREPOINT START ===');
  console.log('Timestamp:', new Date().toISOString());

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No Authorization header');
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: userError } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Грешка при автентикация' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('User authenticated:', user.email);

    const flowUrl = Deno.env.get('FLOW_SHAREPOINT_PO_URL');
    if (!flowUrl) {
      throw new Error('FLOW_SHAREPOINT_PO_URL is not set');
    }

    const requestData: SyncRequest = await req.json();
    const materials = requestData.materials || [];
    const meta = requestData.meta || {};
    const orderDate = new Date().toISOString();

    if (materials.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No materials provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Sending', materials.length, 'materials to Power Automate flow...');

    const results = await Promise.allSettled(
      materials.map((material) =>
        postToFlow(flowUrl, {
          orderDate,
          company: meta.company || '',
          direction: meta.direction || '',
          applicant: meta.applicantFullName || '',
          projectNameOrNumber: meta.projectNameOrNumber || '',
          desiredDate: meta.desiredDate || '',
          deliveryAddress: meta.deliveryAddress || '',
          codeBORA: material.codeBora || '',
          materialName: material.name || '',
          unit: material.unit || '',
          quantity: typeof material.qty === 'number' ? material.qty : 0,
          codeSV: material.codeSV || '',
          nameSV: material.nameSV || '',
        })
      )
    );

    const succeeded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected');

    if (failed.length > 0) {
      const errors = failed.map((r) => (r as PromiseRejectedResult).reason?.message).join('; ');
      console.error('Some items failed:', errors);
    }

    console.log(`Flow sync complete: ${succeeded}/${materials.length} items sent`);

    return new Response(
      JSON.stringify({
        success: true,
        synced: succeeded,
        total: materials.length,
        errors: failed.map((r) => (r as PromiseRejectedResult).reason?.message),
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error:', message);

    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
