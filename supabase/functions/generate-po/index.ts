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
  supplier_name: string;
  items: POItem[];
  delivery_address: string;
  desired_date: string;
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate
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

    // Verify role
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
    const { order_id, supplier_name, items, delivery_address, desired_date } = poReq;

    if (!order_id || !items || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── Build Excel ──────────────────────────────────────────────────────────
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Поръчка');

    // Column widths
    ws.getColumn(1).width = 6;   // №
    ws.getColumn(2).width = 46;  // Наименование
    ws.getColumn(3).width = 12;  // Мярка
    ws.getColumn(4).width = 12;  // Кол-во

    // Helper: apply border to range
    const thinBorder: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
    const fullBorder = { top: thinBorder, left: thinBorder, bottom: thinBorder, right: thinBorder };

    // ── Row 1: Title ─────────────────────────────────────────────────────────
    const titleRow = ws.getRow(1);
    titleRow.height = 28;
    ws.mergeCells('A1:D1');
    const titleCell = ws.getCell('A1');
    titleCell.value = `ПОРЪЧКА № ${order_id.slice(0, 8).toUpperCase()} / ${currentYear()}`;
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF1A3C6E' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } };

    // ── Row 2: blank ─────────────────────────────────────────────────────────
    ws.getRow(2).height = 6;

    // ── Rows 3-5: До / От / Дата ─────────────────────────────────────────────
    const labelFont: Partial<ExcelJS.Font> = { bold: true, size: 11 };
    const valueFont: Partial<ExcelJS.Font> = { size: 11 };

    ws.mergeCells('A3:B3');
    ws.getCell('A3').value = 'До:';
    ws.getCell('A3').font = labelFont;
    ws.mergeCells('C3:D3');
    ws.getCell('C3').value = supplier_name || '';
    ws.getCell('C3').font = valueFont;

    ws.mergeCells('A4:B4');
    ws.getCell('A4').value = 'От:';
    ws.getCell('A4').font = labelFont;
    ws.mergeCells('C4:D4');
    ws.getCell('C4').value = 'Райкомерс Логистика';
    ws.getCell('C4').font = valueFont;

    ws.mergeCells('A5:B5');
    ws.getCell('A5').value = 'Дата:';
    ws.getCell('A5').font = labelFont;
    ws.mergeCells('C5:D5');
    ws.getCell('C5').value = todayFormatted();
    ws.getCell('C5').font = valueFont;

    // ── Row 6: blank ─────────────────────────────────────────────────────────
    ws.getRow(6).height = 6;

    // ── Row 7: Greeting ──────────────────────────────────────────────────────
    ws.mergeCells('A7:D7');
    ws.getCell('A7').value = 'Уважаеми г-н/г-жо,';
    ws.getCell('A7').font = { italic: true, size: 11 };

    ws.mergeCells('A8:D8');
    ws.getCell('A8').value = 'Моля за доставка на следните стоки:';
    ws.getCell('A8').font = { size: 11 };

    // ── Row 9: blank ─────────────────────────────────────────────────────────
    ws.getRow(9).height = 6;

    // ── Row 10: Table header ─────────────────────────────────────────────────
    const headerRowNum = 10;
    const headerRow2 = ws.getRow(headerRowNum);
    headerRow2.height = 20;

    const headerStyle: Partial<ExcelJS.Style> = {
      font: { bold: true, size: 11, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A3C6E' } },
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: fullBorder,
    };

    ['A', 'B', 'C', 'D'].forEach((col, i) => {
      const cell = ws.getCell(`${col}${headerRowNum}`);
      Object.assign(cell, headerStyle);
    });
    ws.getCell(`A${headerRowNum}`).value = '№';
    ws.getCell(`B${headerRowNum}`).value = 'Наименование на стоките';
    ws.getCell(`C${headerRowNum}`).value = 'Мярка';
    ws.getCell(`D${headerRowNum}`).value = 'Кол-во';

    // ── Items ────────────────────────────────────────────────────────────────
    let rowNum = headerRowNum + 1;
    items.forEach((item, i) => {
      const r = ws.getRow(rowNum);
      r.height = 18;

      const rowFill: ExcelJS.Fill = {
        type: 'pattern', pattern: 'solid',
        fgColor: { argb: i % 2 === 0 ? 'FFFFFFFF' : 'FFF2F5FB' },
      };

      const cells: [string, string | number][] = [
        [`A${rowNum}`, i + 1],
        [`B${rowNum}`, item.name],
        [`C${rowNum}`, item.unit],
        [`D${rowNum}`, item.quantity],
      ];
      cells.forEach(([addr, val]) => {
        const cell = ws.getCell(addr);
        cell.value = val;
        cell.font = { size: 11 };
        cell.fill = rowFill;
        cell.border = fullBorder;
        cell.alignment = {
          horizontal: addr.startsWith('A') || addr.startsWith('C') || addr.startsWith('D')
            ? 'center' : 'left',
          vertical: 'middle',
          wrapText: true,
        };
      });
      rowNum++;
    });

    // ── Footer ───────────────────────────────────────────────────────────────
    const footerRows: string[] = [
      '',
      `Адрес за доставка: ${delivery_address || ''}`,
      `Срок на доставка: ${desired_date || ''}`,
      'Начин на плащане: с банков превод до 30 дни след доставка',
      '',
      'Необходими документи: сертификати за качество и инструкции за експлоатация',
      '',
      'Моля за потвърждение на поръчката по позиции.',
      '',
      'С уважение,',
      'Експерт Логистика',
    ];

    footerRows.forEach((text) => {
      ws.mergeCells(`A${rowNum}:D${rowNum}`);
      const cell = ws.getCell(`A${rowNum}`);
      cell.value = text;
      cell.font = { size: 11 };
      cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      rowNum++;
    });

    // ── Serialize ─────────────────────────────────────────────────────────────
    const buffer = await workbook.xlsx.writeBuffer();
    const bytes = new Uint8Array(buffer as ArrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    const shortId = order_id.slice(0, 8).toUpperCase();
    const filename = `PO-${shortId}-${currentYear()}.xlsx`;

    return new Response(
      JSON.stringify({ excelFile: base64, fileName: filename }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    console.error('generate-po error:', err);
    return new Response(
      JSON.stringify({ error: err.message || 'Internal error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
