import { createClient } from 'jsr:@supabase/supabase-js@2';
// @deno-types="npm:@types/exceljs"
import ExcelJS from 'npm:exceljs@4.4.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface POItem {
  name: string;
  unit: string;
  quantity: number;
}

interface PORequest {
  order_id: string;
  supplier_contact: string;
  supplier_gender: 'г-н' | 'г-жа';
  supplier_phone: string;
  supplier_email: string;
  supplier_company: string;
  supplier_ref: string;
  logistics_contact: string;
  logistics_title: string;
  logistics_phone: string;
  logistics_email: string;
  items: POItem[];
  delivery_address: string;
  desired_date: string;
  delivery_date?: string;
  payment_terms?: string;
}

function padTwo(n: number): string {
  return n.toString().padStart(2, '0');
}

function todayFormatted(): string {
  const d = new Date();
  return `${padTwo(d.getDate())}.${padTwo(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function currentYear(): number {
  return new Date().getFullYear();
}

function lastName(fullName: string): string {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profileData } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (!profileData || !['admin', 'logistics'].includes(profileData.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const poReq: PORequest = await req.json();
    const {
      order_id,
      supplier_contact, supplier_gender, supplier_phone, supplier_email, supplier_company, supplier_ref,
      logistics_contact, logistics_title, logistics_phone, logistics_email,
      items, delivery_address, desired_date, delivery_date, payment_terms,
    } = poReq;

    if (!order_id || !items || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── Build Excel ──────────────────────────────────────────────────────────
    // Column layout A-F (6 columns):
    //   A(5)  – № in items table
    //   B(18) – supplier label / item name (merged B-D)
    //   C(26) – supplier value
    //   D(3)  – spacer / part of name merge
    //   E(18) – logistics label / Мярка
    //   F(26) – logistics value / Кол-во

    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Поръчка');

    ws.getColumn(1).width = 5;
    ws.getColumn(2).width = 18;
    ws.getColumn(3).width = 26;
    ws.getColumn(4).width = 3;
    ws.getColumn(5).width = 18;
    ws.getColumn(6).width = 26;

    const thinBorder: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
    const fullBorder = { top: thinBorder, left: thinBorder, bottom: thinBorder, right: thinBorder };
    const BLUE = 'FF1A3C6E';
    const WHITE = 'FFFFFFFF';
    const STRIPE = 'FFF2F5FB';

    // ── Row 1: Title ─────────────────────────────────────────────────────────
    ws.mergeCells(1, 1, 1, 6);
    ws.getRow(1).height = 28;
    const title = ws.getCell(1, 1);
    title.value = `ПОРЪЧКА № ${order_id.slice(0, 8).toUpperCase()} / ${currentYear()}`;
    title.font = { bold: true, size: 14, color: { argb: WHITE } };
    title.alignment = { horizontal: 'center', vertical: 'middle' };
    title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } };

    // ── Row 2: blank ─────────────────────────────────────────────────────────
    ws.getRow(2).height = 8;

    // ── Rows 3–7: Two-column contact block ───────────────────────────────────
    const labelFont: Partial<ExcelJS.Font> = { bold: true, size: 11 };
    const valFont: Partial<ExcelJS.Font> = { size: 11 };

    // Header row "До:" / "От:"
    const contactHeaderRow = 3;
    ws.getRow(contactHeaderRow).height = 16;
    ws.mergeCells(contactHeaderRow, 2, contactHeaderRow, 3);
    const hdTo = ws.getCell(contactHeaderRow, 2);
    hdTo.value = 'До:';
    hdTo.font = { bold: true, size: 11, color: { argb: BLUE } };
    ws.mergeCells(contactHeaderRow, 5, contactHeaderRow, 6);
    const hdFrom = ws.getCell(contactHeaderRow, 5);
    hdFrom.value = 'От:';
    hdFrom.font = { bold: true, size: 11, color: { argb: BLUE } };

    const supplierRows: [string, string][] = [
      ['Служител:', supplier_contact || ''],
      ['Тел:', supplier_phone || ''],
      ['E-поща:', supplier_email || ''],
      ['Фирма:', supplier_company || ''],
      ['Ваш №:', supplier_ref || ''],
    ];

    const logisticsRows: [string, string][] = [
      ['Служител Логистика:', logistics_contact || ''],
      ['Тел.:', logistics_phone || ''],
      ['E-поща:', logistics_email || ''],
      ['Дата:', todayFormatted()],
    ];

    const contactStartRow = contactHeaderRow + 1;
    const maxContactRows = Math.max(supplierRows.length, logisticsRows.length);
    for (let i = 0; i < maxContactRows; i++) {
      const r = contactStartRow + i;
      ws.getRow(r).height = 16;
      if (i < supplierRows.length) {
        const [lbl, val] = supplierRows[i];
        ws.getCell(r, 2).value = lbl;
        ws.getCell(r, 2).font = labelFont;
        ws.getCell(r, 3).value = val;
        ws.getCell(r, 3).font = valFont;
      }
      if (i < logisticsRows.length) {
        const [lbl, val] = logisticsRows[i];
        ws.getCell(r, 5).value = lbl;
        ws.getCell(r, 5).font = labelFont;
        ws.getCell(r, 6).value = val;
        ws.getCell(r, 6).font = valFont;
      }
    }

    const afterContactRow = contactStartRow + maxContactRows;

    // ── Blank ─────────────────────────────────────────────────────────────────
    ws.getRow(afterContactRow).height = 8;

    // ── Greeting ──────────────────────────────────────────────────────────────
    const greetRow = afterContactRow + 1;
    ws.mergeCells(greetRow, 1, greetRow, 6);
    const gc1 = ws.getCell(greetRow, 1);
    const salutation = supplier_gender === 'г-жа' ? 'Уважаема' : 'Уважаеми';
    gc1.value = `${salutation} ${supplier_gender || 'г-н'} ${lastName(supplier_contact) || '[фамилия]'},`;
    gc1.font = { italic: true, size: 11 };
    ws.getRow(greetRow).height = 16;

    const greetRow2 = greetRow + 1;
    ws.mergeCells(greetRow2, 1, greetRow2, 6);
    const gc2 = ws.getCell(greetRow2, 1);
    gc2.value = 'Моля за доставка на следните стоки:';
    gc2.font = { size: 11 };
    ws.getRow(greetRow2).height = 16;

    // ── Blank ─────────────────────────────────────────────────────────────────
    const blankBeforeTable = greetRow2 + 1;
    ws.getRow(blankBeforeTable).height = 6;

    // ── Items table header ────────────────────────────────────────────────────
    const tblHeaderRow = blankBeforeTable + 1;
    ws.getRow(tblHeaderRow).height = 20;

    function applyHeaderStyle(cell: ExcelJS.Cell, value: string) {
      cell.value = value;
      cell.font = { bold: true, size: 11, color: { argb: WHITE } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = fullBorder;
    }

    applyHeaderStyle(ws.getCell(tblHeaderRow, 1), '№');
    ws.mergeCells(tblHeaderRow, 2, tblHeaderRow, 4);
    applyHeaderStyle(ws.getCell(tblHeaderRow, 2), 'Наименование на стоките');
    applyHeaderStyle(ws.getCell(tblHeaderRow, 5), 'Мярка');
    applyHeaderStyle(ws.getCell(tblHeaderRow, 6), 'Кол-во');

    // ── Items ─────────────────────────────────────────────────────────────────
    let rowNum = tblHeaderRow + 1;
    items.forEach((item: POItem, i: number) => {
      ws.getRow(rowNum).height = 18;
      const stripe: ExcelJS.Fill = {
        type: 'pattern', pattern: 'solid',
        fgColor: { argb: i % 2 === 0 ? 'FFFFFFFF' : STRIPE },
      };

      const cA = ws.getCell(rowNum, 1);
      cA.value = i + 1;
      cA.font = { size: 11 };
      cA.fill = stripe;
      cA.border = fullBorder;
      cA.alignment = { horizontal: 'center', vertical: 'middle' };

      ws.mergeCells(rowNum, 2, rowNum, 4);
      const cB = ws.getCell(rowNum, 2);
      cB.value = item.name;
      cB.font = { size: 11 };
      cB.fill = stripe;
      cB.border = fullBorder;
      cB.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      const cE = ws.getCell(rowNum, 5);
      cE.value = item.unit;
      cE.font = { size: 11 };
      cE.fill = stripe;
      cE.border = fullBorder;
      cE.alignment = { horizontal: 'center', vertical: 'middle' };

      const cF = ws.getCell(rowNum, 6);
      cF.value = item.quantity;
      cF.font = { size: 11 };
      cF.fill = stripe;
      cF.border = fullBorder;
      cF.alignment = { horizontal: 'center', vertical: 'middle' };

      rowNum++;
    });

    // ── Footer ────────────────────────────────────────────────────────────────
    const footerLines: string[] = [
      '',
      'Необходими документи:',
      '   сертификати за качество и инструкции за експлоатация',
      `Условия на плащане: ${payment_terms || 'с банков превод до 30 дни след доставка'}`,
      ...(delivery_address ? [`Адрес за доставка: ${delivery_address}`] : []),
      ...(delivery_date ? [`Дата на доставка: ${delivery_date}`] : []),
      ...(desired_date ? [`Срок на доставка: ${desired_date}`] : []),

      '',
      'Моля за потвърждение на поръчката по позиции.',
      'Благодарим предварително!',
      '',
      'С уважение,',
      logistics_contact || 'Експерт Логистика',
      logistics_title || 'Експерт Логистика',
    ];

    for (const line of footerLines) {
      ws.mergeCells(rowNum, 1, rowNum, 6);
      const cell = ws.getCell(rowNum, 1);
      cell.value = line;
      cell.font = { size: 11 };
      cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      ws.getRow(rowNum).height = 16;
      rowNum++;
    }

    // ── Serialize ─────────────────────────────────────────────────────────────
    const buffer = await workbook.xlsx.writeBuffer();
    const bytes = new Uint8Array(buffer as ArrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    const shortId = order_id.slice(0, 8).toUpperCase();
    const d = new Date();
    const dateStamp = `${padTwo(d.getDate())}-${padTwo(d.getMonth() + 1)}-${d.getFullYear()}`;
    const safeSupplier = (supplier_company || supplier_contact || '')
      .trim()
      .replace(/[^а-яА-Яa-zA-Z0-9\s_-]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 40);
    const filename = safeSupplier
      ? `PO-${safeSupplier}-${dateStamp}.xlsx`
      : `PO-${shortId}-${dateStamp}.xlsx`;

    return new Response(
      JSON.stringify({ excelFile: base64, fileName: filename }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal error';
    console.error('generate-po error:', err);
    return new Response(
      JSON.stringify({ error: msg }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
