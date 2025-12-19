import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_DOMAIN = 'raicommerce.bg';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface SignupRequest {
  email: string;
  password: string;
  metadata?: {
    company_name?: string;
    contact_name?: string;
    phone?: string;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body: SignupRequest = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const metadata = body.metadata || {};

    console.log('🔐 Registration attempt for:', email);

    if (!email || !password) {
      console.error('❌ Missing email or password');
      return new Response(
        JSON.stringify({ error: 'Имейл и парола са задължителни' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const emailParts = email.split('@');
    if (emailParts.length !== 2) {
      console.error('❌ Invalid email format');
      return new Response(
        JSON.stringify({ error: 'Невалиден имейл адрес' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const domain = emailParts[1].toLowerCase();
    console.log('📧 Email domain:', domain);

    if (domain !== ALLOWED_DOMAIN) {
      console.error(`❌ Domain rejected: ${domain} (expected: ${ALLOWED_DOMAIN})`);
      return new Response(
        JSON.stringify({
          error: `Регистрацията е разрешена само за имейли с домейн @${ALLOWED_DOMAIN}`,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('✅ Domain validated successfully');

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      console.error('❌ Missing environment variables');
      return new Response(
        JSON.stringify({ error: 'Сървърна грешка при конфигурация' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    console.log('👤 Creating user via admin API...');

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        org: 'RAI Commerce',
        full_name: metadata.contact_name || '',
        ...metadata,
      },
    });

    if (error) {
      console.error('❌ User creation failed:', error.message);

      let errorMessage = 'Грешка при регистрация';
      if (error.message.includes('already registered')) {
        errorMessage = 'Потребител с този имейл вече съществува';
      }

      return new Response(
        JSON.stringify({ error: errorMessage }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('✅ User created successfully:', data.user?.id);

    if (data.user) {
      if (!data.user.email_confirmed_at) {
        console.log('📧 Confirming email...');
        const { error: confirmError } = await adminClient.auth.admin.updateUserById(
          data.user.id,
          { email_confirm: true }
        );

        if (confirmError) {
          console.error('⚠️ Email confirmation failed:', confirmError.message);
        } else {
          console.log('✅ Email confirmed successfully');
        }
      }

      if (metadata.company_name) {
        console.log('📝 Updating profile with company information...');

        const { error: profileError } = await adminClient
          .from('profiles')
          .update({
            company_name: metadata.company_name,
            contact_name: metadata.contact_name || '',
            phone: metadata.phone || '',
          })
          .eq('id', data.user.id);

        if (profileError) {
          console.error('⚠️ Profile update failed:', profileError.message);
        } else {
          console.log('✅ Profile updated successfully');
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId: data.user?.id,
        message: 'Регистрацията е успешна!',
      }),
      {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (e: any) {
    console.error('💥 Unexpected error:', e);
    return new Response(
      JSON.stringify({
        error: 'Неочаквана грешка при регистрация',
        details: e.message || String(e),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});