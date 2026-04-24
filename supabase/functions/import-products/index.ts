import { createClient } from 'jsr:@supabase/supabase-js@2';
import ExcelJS from 'npm:exceljs@4';

const ADMIN_EMAIL = 'k.vassev@raicommerce.bg';
const BATCH_SIZE = 500;
const REQUIRED_COLUMNS = ['Продуктов код BORA', 'Наименование BORA'];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ImportResult {
  success: boolean;
  message: string;
  imported: number;
  updated: number;
  skipped: number;
  errorDetails: string[];
}

interface ProductRow {
  code_bora: string;
  name: string;
  unit: string;
  categoryName: string | null;
  supplier: string | null;
  manufacturer: string | null;
  code_sv: string | null;
  name_sv: string | null;
  rowNum: number;
}

function formatError(error: any): string {
  try {
    if (typeof error === 'string') return error;

    if (error.message) {
      let msg = error.message;
      if (error.code) msg += ` (PostgreSQL Code: ${error.code})`;
      if (error.hint) msg += `\n💡 Hint: ${error.hint}`;
      if (error.details) msg += `\n📋 Details: ${error.details}`;
      if (error.constraint) msg += `\n🔒 Constraint: ${error.constraint}`;
      return msg;
    }

    return JSON.stringify(error, null, 2);
  } catch {
    return String(error);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log('=== IMPORT PRODUCTS START ===');
  console.log('Timestamp:', new Date().toISOString());

  const startTime = Date.now();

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
          error: 'Грешка при автентикация',
          details: formatError(userError)
        }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (user.email !== ADMIN_EMAIL) {
      return new Response(
        JSON.stringify({
          error: `Достъпът е отказан. Само администратор (${ADMIN_EMAIL}) може да импортира материали.`
        }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('✅ User authenticated:', user.email);
    console.log('\n📥 ===== STARTING IMPORT PROCESS =====');
    console.log('⚠️  NOTE: To clear the catalog before import, use the "Изчисти списъка с материали" button first.');

    let formData;
    try {
      formData = await req.formData();
    } catch (formError) {
      return new Response(
        JSON.stringify({
          error: 'Грешка при четене на данните от формата',
          details: formatError(formError)
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const file = formData.get('file') as File;

    if (!file) {
      return new Response(
        JSON.stringify({ error: 'Не е предоставен файл' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('📄 File received:', file.name, '| Size:', file.size, 'bytes');

    console.log('📖 Reading Excel file...');
    let workbook: ExcelJS.Workbook;
    let rows: any[] = [];
    try {
      const arrayBuffer = await file.arrayBuffer();
      console.log('Array buffer size:', arrayBuffer.byteLength, 'bytes');
      workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
    } catch (xlsxError) {
      return new Response(
        JSON.stringify({
          error: 'Грешка при четене на Excel файла. Уверете се, че файлът е валиден .xlsx или .xls формат.',
          details: formatError(xlsxError)
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      return new Response(
        JSON.stringify({ error: 'Excel файлът не съдържа sheet-ове' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let headers: string[] = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        headers = row.values as string[];
        headers.shift();
      } else {
        const rowData: any = {};
        (row.values as any[]).forEach((value, index) => {
          if (index > 0 && headers[index - 1]) {
            rowData[headers[index - 1]] = value;
          }
        });
        if (Object.keys(rowData).length > 0) {
          rows.push(rowData);
        }
      }
    });

    console.log('📝 Total rows in Excel:', rows.length);

    if (rows.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Excel файлът е празен или не съдържа данни' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (rows.length > 50000) {
      return new Response(
        JSON.stringify({ error: `Твърде много редове (${rows.length}). Максималният лимит е 50,000 реда.` }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const fileColumns = Object.keys(rows[0]);
    const missingColumns: string[] = [];

    for (const requiredCol of REQUIRED_COLUMNS) {
      const hasColumn = fileColumns.some(col =>
        col.toLowerCase().trim() === requiredCol.toLowerCase().trim()
      );

      if (!hasColumn) {
        missingColumns.push(requiredCol);
      }
    }

    const normalizeHeader = (header: string) =>
      header.trim().toLowerCase().replace(/\s+/g, ' ');

    const codeBoraColumn = fileColumns.find(col =>
      normalizeHeader(col) === normalizeHeader('Продуктов код BORA')
    );

    if (!codeBoraColumn) {
      return new Response(
        JSON.stringify({
          error: `Липсва задължителната колона 'Продуктов код BORA'. Проверете дали в Excel файла има колона с хедър 'Продуктов код BORA'.`,
          details: `Намерени колони: ${fileColumns.join(', ')}\n\n⚠️ Очаквани хедъри:\n- 'Продуктов код BORA' (задължителен)\n- 'Наименование BORA' (задължителен)\n- 'Продуктов код СВ' (незадължителен)\n- 'Наименование СВ' (незадължителен)`
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (missingColumns.length > 0) {
      return new Response(
        JSON.stringify({
          error: `Excel файлът не съдържа задължителните колони: ${missingColumns.join(', ')}`,
          details: `Очаквани: ${REQUIRED_COLUMNS.join(', ')}\nНамерени: ${fileColumns.join(', ')}`
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('✅ Column validation passed');

    console.log('🔄 Parsing and validating rows...');
    console.log('📊 Автоматична нормализация на данни:');
    console.log('  - Премахване на начални и крайни интервали (trim)');
    console.log('  - Конвертиране в главни букви (toUpperCase) за:');
    console.log('    • Категория');
    console.log('    • Доставчик');
    console.log('    • Производител\n');

    const validRows: ProductRow[] = [];
    const errorDetails: string[] = [];
    let skipped = 0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2;

      const codeBora = row[codeBoraColumn];
      const nameBoraCol = fileColumns.find(c => normalizeHeader(c) === normalizeHeader('Наименование BORA'));
      const nameBoraVal = nameBoraCol ? row[nameBoraCol] : undefined;
      const codeSvCol = fileColumns.find(c => normalizeHeader(c) === normalizeHeader('Продуктов код СВ'));
      const nameSvCol = fileColumns.find(c => normalizeHeader(c) === normalizeHeader('Наименование СВ'));
      const codeSv = codeSvCol ? row[codeSvCol] : undefined;
      const nameSv = nameSvCol ? row[nameSvCol] : undefined;

      if (!codeBora) {
        skipped++;
        errorDetails.push(`Ред ${rowNum}: Липсва задължителен 'Продуктов код BORA'.`);
        continue;
      }

      if (!nameBoraVal) {
        skipped++;
        errorDetails.push(`Ред ${rowNum}: Липсва задължително 'Наименование BORA'.`);
        continue;
      }

      validRows.push({
        code_bora: String(codeBora).trim(),
        name: String(nameBoraVal).trim(),
        unit: 'бр.',
        categoryName: null,
        supplier: null,
        manufacturer: null,
        code_sv: codeSv ? String(codeSv).trim() : null,
        name_sv: nameSv ? String(nameSv).trim() : null,
        rowNum,
      });
    }

    console.log(`✅ Validation complete: ${validRows.length} valid rows, ${skipped} skipped`);

    if (validRows.length === 0) {
      return new Response(
        JSON.stringify({
          error: 'Няма валидни редове за импортиране',
          errorDetails
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('\n🔐 ===== STARTING BATCH IMPORT =====');
    console.log(`Total rows: ${validRows.length}`);
    console.log(`Batch size: ${BATCH_SIZE} rows per batch`);

    const totalBatches = Math.ceil(validRows.length / BATCH_SIZE);
    console.log(`Total batches: ${totalBatches}`);

    let totalImported = 0;
    let totalUpdated = 0;
    const categoryMap = new Map<string, string>();

    try {
      console.log('📂 Loading existing categories...');
      const { data: categories, error: catError } = await supabaseClient
        .from('categories')
        .select('id, name');

      if (catError) {
        throw new Error(`Грешка при зареждане на категории: ${formatError(catError)}`);
      }

      categories?.forEach((cat: any) => {
        categoryMap.set(cat.name.toUpperCase().trim(), cat.id);
      });

      console.log(`✅ Loaded ${categories?.length || 0} categories\n`);

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const batchStart = batchIndex * BATCH_SIZE;
        const batchEnd = Math.min(batchStart + BATCH_SIZE, validRows.length);
        const batch = validRows.slice(batchStart, batchEnd);

        console.log(`📦 Processing batch ${batchIndex + 1}/${totalBatches} (rows ${batchStart + 1}-${batchEnd})`);

        const batchProducts: any[] = [];

        for (const productRow of batch) {
          let categoryId: string | null = null;

          if (productRow.categoryName) {
            const catNameUpper = productRow.categoryName.toUpperCase().trim();
            categoryId = categoryMap.get(catNameUpper) || null;

            if (!categoryId) {
              console.log(`  ➕ Creating category: "${productRow.categoryName}"`);

              const { data: newCategory, error: createCatError } = await supabaseClient
                .from('categories')
                .insert({ name: productRow.categoryName })
                .select()
                .single();

              if (createCatError) {
                const errorMsg = `Ред ${productRow.rowNum}: Не може да се създаде категория "${productRow.categoryName}" - ${formatError(createCatError)}`;
                console.error('  ❌', errorMsg);
                throw new Error(errorMsg);
              }

              categoryId = newCategory.id;
              categoryMap.set(catNameUpper, categoryId);
            }
          }

          batchProducts.push({
            code_bora: productRow.code_bora,
            name: productRow.name,
            unit: productRow.unit,
            category_id: categoryId,
            supplier: productRow.supplier,
            manufacturer: productRow.manufacturer,
            code_sv: productRow.code_sv,
            name_sv: productRow.name_sv,
          });
        }

        console.log(`  💾 Upserting ${batchProducts.length} products...`);
        console.log(`  🔧 UPSERT strategy: ON CONFLICT (code_bora) DO UPDATE`);
        console.log(`  📋 Constraint used: products_code_bora_unique`);
        console.log(`  ⚙️  Behavior: Duplicate code_bora will UPDATE existing record`);

        const { error: upsertError } = await supabaseClient
          .from('products')
          .upsert(batchProducts, {
            onConflict: 'code_bora',
            ignoreDuplicates: false,
            defaultToNull: false
          });

        if (upsertError) {
          const errorMsg = `UPSERT грешка в batch ${batchIndex + 1}: ${formatError(upsertError)}`;
          console.error('  ❌', errorMsg);
          console.error('  📦 Failed batch data (first 3 products):', JSON.stringify(batchProducts.slice(0, 3), null, 2));
          throw new Error(errorMsg);
        }

        totalImported += batchProducts.length;

        console.log(`  ✅ Batch ${batchIndex + 1} completed successfully`);
        console.log(`  📈 Running total: ${totalImported} imported\n`);
      }

      console.log('✅ ===== ALL BATCHES COMPLETED SUCCESSFULLY =====');
      console.log(`Total imported products: ${totalImported}`);
      console.log(`Total skipped rows: ${skipped}`);

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      console.log(`⏱️  Total time: ${elapsed} seconds`);

      const result: ImportResult = {
        success: true,
        message: `✅ Импортът завърши успешно!\n\n📊 Импортирани материали: ${totalImported}\n⚠️  Пропуснати редове: ${skipped}\n\n📦 Обработени партиди: ${totalBatches}\n⏱️  Време: ${elapsed}s`,
        imported: totalImported,
        updated: 0,
        skipped,
        errorDetails: errorDetails.slice(0, 100),
      };

      if (errorDetails.length > 100) {
        result.errorDetails.push(`... и още ${errorDetails.length - 100} забележки`);
      }

      return new Response(
        JSON.stringify(result),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );

    } catch (batchError: any) {
      console.error('\n❌ ===== BATCH IMPORT FAILED =====');
      console.error('Error:', formatError(batchError));
      console.error('Progress before error:', totalImported, 'imported');

      return new Response(
        JSON.stringify({
          error: `❌ Импортът беше прекъснат поради грешка:\n\n${batchError.message}`,
          details: formatError(batchError),
          progress: {
            processedBeforeError: totalImported,
            imported: totalImported,
            updated: 0,
            totalRows: validRows.length
          }
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

  } catch (error: any) {
    console.error('\n💥 ===== CRITICAL IMPORT ERROR =====');
    console.error('Error type:', error.constructor?.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

    return new Response(
      JSON.stringify({
        error: `💥 Критична грешка при импорт:\n\n${error.message || 'Неизвестна грешка'}`,
        details: formatError(error),
        stack: error.stack?.split('\n').slice(0, 10).join('\n') || 'Няма stack trace',
        elapsed: `${elapsed}s`
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});