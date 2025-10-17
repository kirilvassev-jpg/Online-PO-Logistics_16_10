import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
  'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
  'Pragma': 'no-cache',
  'Expires': '0',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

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

    const { data: { user }, error: userError } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({
          error: 'Грешка при автентикация',
        }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('🔍 ===== LOADING FILTERS (NO CACHE) =====');
    console.log('User:', user.email);
    console.log('Timestamp:', new Date().toISOString());

    const [suppliersResult, manufacturersResult, categoriesResult] = await Promise.all([
      supabaseClient.rpc('get_distinct_suppliers'),
      supabaseClient.rpc('get_distinct_manufacturers'),
      supabaseClient.rpc('get_distinct_categories'),
    ]);

    if (suppliersResult.error) {
      console.error('❌ Suppliers error:', suppliersResult.error);
      throw suppliersResult.error;
    }

    if (manufacturersResult.error) {
      console.error('❌ Manufacturers error:', manufacturersResult.error);
      throw manufacturersResult.error;
    }

    if (categoriesResult.error) {
      console.error('❌ Categories error:', categoriesResult.error);
      throw categoriesResult.error;
    }

    const suppliers = suppliersResult.data?.map((item: any) => item.supplier) || [];
    const manufacturers = manufacturersResult.data?.map((item: any) => item.manufacturer) || [];
    const categories = categoriesResult.data || [];

    console.log('✅ Loaded filters:');
    console.log('  Suppliers:', suppliers.length, suppliers.slice(0, 5));
    console.log('  Manufacturers:', manufacturers.length, manufacturers.slice(0, 5));
    console.log('  Categories:', categories.length, categories.slice(0, 5));
    console.log('📦 Full result object:', JSON.stringify({
      suppliers: suppliers.slice(0, 3),
      manufacturers: manufacturers.slice(0, 3),
      categories: categories.slice(0, 3),
    }, null, 2));

    const result = {
      suppliers,
      manufacturers,
      categories,
      timestamp: new Date().toISOString(),
    };

    return new Response(
      JSON.stringify(result),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error: any) {
    console.error('💥 Critical error loading filters:', error);
    return new Response(
      JSON.stringify({
        error: 'Грешка при зареждане на филтрите',
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
