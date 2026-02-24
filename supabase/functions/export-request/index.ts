import { createClient } from 'jsr:@supabase/supabase-js@2';
import ExcelJS from 'npm:exceljs@4.4.0';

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
  note: string;
}

interface RequestMeta {
  companyName?: string;
  applicantFullName?: string;
  projectNameOrNumber?: string;
  desiredDate?: string;
  deliveryAddress?: string;
  additionalNotes?: string;
}

interface ExportRequest {
  materials: Material[];
  meta?: RequestMeta;
}

async function generateRequestXlsx(
  materials: Material[],
  meta: RequestMeta = {}
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();

  workbook.creator = 'RAI Commerce';
  workbook.created = new Date();

  const orderSheet = workbook.addWorksheet('Заявка');

  orderSheet.columns = [
    { width: 35 },
    { width: 40 },
  ];

  const metaRows = [
    ['ДАННИ НА ЗАЯВКАТА', ''],
    ['', ''],
    ['Име на фирма/направление:', meta.companyName || ''],
    ['Име и Фамилия на Заявителя:', meta.applicantFullName || ''],
    ['Наименование на обект / № Възлагане:', meta.projectNameOrNumber || ''],
    ['Желана дата на доставка:', meta.desiredDate || ''],
    ['Адрес за доставка:', meta.deliveryAddress || ''],
    ['', ''],
    ['Допълнителни забележки:', meta.additionalNotes || ''],
  ];

  metaRows.forEach((row) => {
    const addedRow = orderSheet.addRow(row);
    addedRow.font = { name: 'Calibri', size: 11 };
    if (row[0] && row[0].includes(':')) {
      addedRow.getCell(1).font = { bold: true };
    }
  });

  const firstRow = orderSheet.getRow(1);
  firstRow.font = { bold: true, size: 14 };
  firstRow.alignment = { vertical: 'middle' };

  const materialsSheet = workbook.addWorksheet('Материали');

  materialsSheet.columns = [
    { key: 'codeBora', width: 14 },
    { key: 'name', width: 35 },
    { key: 'unit', width: 14 },
    { key: 'qty', width: 12 },
    { key: 'note', width: 25 },
  ];

  const tableData = materials.map((m) => ({
    codeBora: m.codeBora || '',
    name: m.name || '',
    unit: m.unit || '',
    qty: typeof m.qty === 'number' ? m.qty : 0,
    note: m.note || '',
  }));

  materialsSheet.addTable({
    name: 'tblMaterials',
    ref: 'A1',
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleMedium2',
      showRowStripes: true,
    },
    columns: [
      { name: 'Код BORA', filterButton: true },
      { name: 'Име', filterButton: true },
      { name: 'Мерна единица', filterButton: true },
      { name: 'Количество', filterButton: true },
      { name: 'Забележка', filterButton: true },
    ],
    rows: tableData.map((item) => [
      item.codeBora,
      item.name,
      item.unit,
      item.qty,
      item.note,
    ]),
  });

  const headerRow = materialsSheet.getRow(1);
  headerRow.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  for (let i = 2; i <= tableData.length + 1; i++) {
    const row = materialsSheet.getRow(i);
    row.getCell(4).numFmt = '0.00';
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log('=== EXPORT REQUEST START ===');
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

    const requestData: ExportRequest = await req.json();

    const materials = requestData.materials || [];
    const meta = requestData.meta || {};

    console.log('Generating Excel file with', materials.length, 'materials...');

    const excelBuffer = await generateRequestXlsx(materials, meta);

    const binString = Array.from(excelBuffer, (byte) =>
      String.fromCodePoint(byte),
    ).join('');
    const excelBase64 = btoa(binString);

    const safeCompanyName = (meta.companyName || 'Logistika')
      .replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');
    const safeApplicantName = (meta.applicantFullName || 'Zaiavka')
      .replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');
    const todayDate = new Date().toISOString().split('T')[0];
    const fileName = `Zaiavka_Logistika_${safeApplicantName}_${todayDate}.xlsx`;

    console.log('Excel file generated:', fileName);

    return new Response(
      JSON.stringify({
        success: true,
        excelFile: excelBase64,
        fileName: fileName,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error: any) {
    console.error('Error:', error);

    return new Response(
      JSON.stringify({
        error: error.message || 'Грешка при генериране на Excel файл',
        details: error.toString()
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
