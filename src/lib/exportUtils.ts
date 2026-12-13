import { VisitorRecord } from '../types/visitor';
import { formatGeneratedTimestamp, isNotCheckedOut, parseTimeToMinutes } from './dateUtils';

/**
 * Neutralize potential CSV formula injection while keeping normal values intact.
 */
function sanitizeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export visitors to an Excel-ready CSV file with UTF-8 BOM (\uFEFF) so
 * Unicode / Bengali text opens cleanly in Microsoft Excel.
 */
export function exportVisitorsToCsv(
  visitors: VisitorRecord[],
  options: {
    mode: 'date' | 'all';
    selectedDate?: string;
  }
): void {
  const sorted = [...visitors].sort((a, b) => {
    if (a.date !== b.date) {
      // Chronological date sort (dd.MM.yyyy -> yyyyMMdd)
      const ka = a.date.split('.').reverse().join('');
      const kb = b.date.split('.').reverse().join('');
      return ka.localeCompare(kb);
    }
    return parseTimeToMinutes(a.inTime) - parseTimeToMinutes(b.inTime);
  });

  const rows: string[] = [];

  // Corporate header banner rows
  rows.push(sanitizeCsvCell('Maheen Accessories Ltd.'));
  rows.push(sanitizeCsvCell('Dashergaon, Bandar, Narayanganj'));
  rows.push(
    sanitizeCsvCell(
      options.mode === 'date' && options.selectedDate
        ? `Visitor / Guest In-Out Register - 2026 (Date: ${options.selectedDate})`
        : 'Visitor / Guest In-Out Register - 2026 (All-Time Records)'
    )
  );
  rows.push(sanitizeCsvCell(`Generated on: ${formatGeneratedTimestamp()}`));
  rows.push('');

  // 10 columns
  const headers = [
    'SL No',
    'Date',
    'Visitor Name',
    'Come From',
    'Purpose',
    'To (Person/Dept)',
    'In Time',
    'Out Time',
    'Entered By',
    'Remarks',
  ];
  rows.push(headers.map(sanitizeCsvCell).join(','));

  sorted.forEach((v, idx) => {
    const row = [
      idx + 1,
      v.date,
      v.name,
      v.comeFrom || '-',
      v.purpose || '-',
      v.toDepartment || '-',
      v.inTime || '-',
      v.outTime || '',
      v.enteredBy || '-',
      v.remarks || '',
    ];
    rows.push(row.map(sanitizeCsvCell).join(','));
  });

  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const safeDate = (options.selectedDate || 'AllTime').replace(/\./g, '-');
  const filename =
    options.mode === 'date'
      ? `Maheen_Visitor_Register_${safeDate}.csv`
      : `Maheen_Visitor_Register_AllTime_${formatGeneratedTimestamp().slice(0, 10).replace(/\./g, '-')}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Word-wrap helper for HTML5 canvas table cells */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];

  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Break overly long single words character-by-character
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

interface RegisterColumn {
  label: string;
  width: number;
  align: 'left' | 'center';
}

/**
 * Render an official paper-style Visitor Register onto a high-resolution (1920px wide)
 * offscreen HTML5 canvas and return the canvas + suggested .jpg filename.
 */
export function renderRegisterCanvas(
  visitors: VisitorRecord[],
  selectedDate: string
): { canvas: HTMLCanvasElement; filename: string } {
  const sorted = [...visitors].sort(
    (a, b) => parseTimeToMinutes(a.inTime) - parseTimeToMinutes(b.inTime)
  );

  const CANVAS_WIDTH = 1920;
  const MARGIN_X = 60;
  const TABLE_WIDTH = CANVAS_WIDTH - MARGIN_X * 2; // 1800px
  const HEADER_SECTION_HEIGHT = 215;
  const TABLE_HEADER_HEIGHT = 64;
  const FOOTER_HEIGHT = 125;
  const CELL_PAD_X = 14;
  const CELL_PAD_Y = 14;
  const LINE_HEIGHT = 27;
  const MIN_ROW_HEIGHT = 54;

  // Column widths sum to exactly 1800px
  const columns: RegisterColumn[] = [
    { label: 'SL NO', width: 90, align: 'center' },
    { label: 'Date', width: 155, align: 'center' },
    { label: 'Visitor/Guest -Name', width: 295, align: 'left' },
    { label: 'Come From', width: 275, align: 'left' },
    { label: 'Purpose', width: 205, align: 'left' },
    { label: 'To', width: 195, align: 'left' },
    { label: 'In Time', width: 150, align: 'center' },
    { label: 'Out Time', width: 185, align: 'center' },
    { label: 'Remarks', width: 250, align: 'left' },
  ];

  // Measure pass using temporary context
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d')!;

  const FONT_REGULAR = '400 20px "DM Sans", Arial, sans-serif';
  const FONT_BOLD = '700 20px "DM Sans", Arial, sans-serif';
  const FONT_MONO = '600 19px "JetBrains Mono", monospace';

  interface MeasuredRow {
    cells: string[][];
    height: number;
    isNotOut: boolean;
  }

  const measuredRows: MeasuredRow[] = sorted.map((v, idx) => {
    const rawValues = [
      String(idx + 1).padStart(2, '0'),
      v.date,
      v.name,
      v.comeFrom || '-',
      v.purpose || '-',
      v.toDepartment || '-',
      v.inTime || '-',
      v.outTime || '',
      v.remarks || '',
    ];

    const wrappedCells = rawValues.map((val, colIdx) => {
      if (colIdx === 2) measureCtx.font = FONT_BOLD;
      else if (colIdx === 7 && isNotCheckedOut(val)) measureCtx.font = FONT_BOLD;
      else if (colIdx === 0 || colIdx === 1 || colIdx === 6) measureCtx.font = FONT_MONO;
      else measureCtx.font = FONT_REGULAR;

      return wrapCanvasText(measureCtx, val, columns[colIdx].width - CELL_PAD_X * 2);
    });

    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const rowHeight = Math.max(MIN_ROW_HEIGHT, maxLines * LINE_HEIGHT + CELL_PAD_Y * 2);

    return {
      cells: wrappedCells,
      height: rowHeight,
      isNotOut: isNotCheckedOut(v.outTime),
    };
  });

  const emptyStateHeight = sorted.length === 0 ? 110 : 0;
  const bodyHeight =
    measuredRows.reduce((sum, r) => sum + r.height, 0) + emptyStateHeight;
  const totalHeight =
    HEADER_SECTION_HEIGHT + TABLE_HEADER_HEIGHT + bodyHeight + FOOTER_HEIGHT;

  // Render at 2x Full HD (3840px physical width) for razor-sharp text and borders,
  // stepping down safely only for extremely tall multi-hundred-row registers.
  const MAX_CANVAS_HEIGHT = 15000;
  const renderScale =
    totalHeight * 2 <= MAX_CANVAS_HEIGHT
      ? 2
      : Math.max(1, Math.min(2, MAX_CANVAS_HEIGHT / totalHeight));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(CANVAS_WIDTH * renderScale);
  canvas.height = Math.round(totalHeight * renderScale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(renderScale, renderScale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Crisp pure white background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_WIDTH, totalHeight);

  // Outer document border frame
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 24, CANVAS_WIDTH - 56, totalHeight - 48);

  // Corporate Header Block
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '800 42px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Maheen Accessories Ltd.', CANVAS_WIDTH / 2, 74);

  ctx.font = '500 22px "DM Sans", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Dashergaon, Bandar, Narayanganj', CANVAS_WIDTH / 2, 114);

  // Register Title Ribbon
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 27px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Visitor / Guest In-Out Register - 2026', CANVAS_WIDTH / 2, 158);

  // Subtle decorative double rule under title
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 186);
  ctx.lineTo(MARGIN_X + TABLE_WIDTH, 186);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 191);
  ctx.lineTo(MARGIN_X + TABLE_WIDTH, 191);
  ctx.stroke();

  // Date label aligned right above table
  ctx.textAlign = 'right';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1E293B';
  ctx.fillText(`Register Date: ${selectedDate}`, MARGIN_X + TABLE_WIDTH, 174);

  // Table Header Row
  const tableTop = HEADER_SECTION_HEIGHT;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(MARGIN_X, tableTop, TABLE_WIDTH, TABLE_HEADER_HEIGHT);

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, tableTop, TABLE_WIDTH, TABLE_HEADER_HEIGHT);

  let curX = MARGIN_X;
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 19px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'middle';

  columns.forEach((col, i) => {
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(curX, tableTop);
      ctx.lineTo(curX, tableTop + TABLE_HEADER_HEIGHT);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillText(col.label, curX + col.width / 2, tableTop + TABLE_HEADER_HEIGHT / 2);
    curX += col.width;
  });

  // Table Body Rows
  let curY = tableTop + TABLE_HEADER_HEIGHT;

  if (measuredRows.length === 0) {
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, curY, TABLE_WIDTH, emptyStateHeight);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 22px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `No visitors registered for ${selectedDate}.`,
      CANVAS_WIDTH / 2,
      curY + emptyStateHeight / 2
    );
    curY += emptyStateHeight;
  } else {
    measuredRows.forEach((row, rowIdx) => {
      // Subtle zebra striping for scannability
      if (rowIdx % 2 === 1) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(MARGIN_X, curY, TABLE_WIDTH, row.height);
      }

      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(MARGIN_X, curY, TABLE_WIDTH, row.height);

      let colX = MARGIN_X;
      columns.forEach((col, colIdx) => {
        if (colIdx > 0) {
          ctx.beginPath();
          ctx.moveTo(colX, curY);
          ctx.lineTo(colX, curY + row.height);
          ctx.stroke();
        }

        const lines = row.cells[colIdx];
        const blockHeight = lines.length * LINE_HEIGHT;
        const startY = curY + (row.height - blockHeight) / 2 + LINE_HEIGHT / 2;

        if (colIdx === 2) {
          // Visitor Name in BOLD
          ctx.font = FONT_BOLD;
          ctx.fillStyle = '#0F172A';
        } else if (colIdx === 7 && row.isNotOut) {
          // "Not Checked Out" in BOLD RED
          ctx.font = FONT_BOLD;
          ctx.fillStyle = '#DC2626';
        } else if (colIdx === 0 || colIdx === 1 || colIdx === 6 || colIdx === 7) {
          ctx.font = FONT_MONO;
          ctx.fillStyle = '#1E293B';
        } else {
          ctx.font = FONT_REGULAR;
          ctx.fillStyle = '#1E293B';
        }

        ctx.textAlign = col.align;
        const textX = col.align === 'center' ? colX + col.width / 2 : colX + CELL_PAD_X;

        lines.forEach((lineText, lineIdx) => {
          ctx.fillText(lineText, textX, startY + lineIdx * LINE_HEIGHT);
        });

        colX += col.width;
      });

      curY += row.height;
    });
  }

  // Footer Summary
  const footerTop = curY + 34;
  const generatedAt = formatGeneratedTimestamp();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 19px "DM Sans", Arial, sans-serif';
  ctx.fillText(
    `Summary: Total ${sorted.length} visitor(s) registered on ${selectedDate}. Generated on ${generatedAt}`,
    MARGIN_X,
    footerTop
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = '600 19px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Prepared by Maheen Accessories Ltd.', MARGIN_X + TABLE_WIDTH, footerTop);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 15px "DM Sans", Arial, sans-serif';
  ctx.fillText('Visitor In/Out Register v1.4.3 • Powered by Tanvir.', MARGIN_X, footerTop + 34);

  const safeDate = selectedDate.replace(/\./g, '-');
  const filename = `Maheen_Visitor_Register_${safeDate}.jpg`;

  return { canvas, filename };
}

/**
 * Directly download a rendered register canvas as a high-resolution .jpg file locally.
 */
export async function downloadRegisterJpg(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode JPG image'))),
      'image/jpeg',
      1.0
    );
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Directly copy a rendered register canvas image to the system clipboard.
 * Uses image/png MIME type for universal ClipboardItem browser compatibility.
 */
export async function copyRegisterImageToClipboard(
  canvas: HTMLCanvasElement
): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Image clipboard copy is not supported in this browser. Please use Download Image.');
  }

  const pngBlob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG image for clipboard'))),
      'image/png'
    );
  });

  await navigator.clipboard.write([
    new ClipboardItem({
      'image/png': pngBlob,
    }),
  ]);
}

/**
 * Normalize user-entered WhatsApp phone numbers to international digits.
 * Automatically adds Bangladesh country code (88) for 11-digit 01XXXXXXXXX numbers.
 */
export function sanitizeWhatsAppNumber(raw: string): string {
  let digits = (raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (/^01[3-9]\d{8}$/.test(digits)) {
    digits = `88${digits}`;
  }
  return digits.slice(0, 20);
}

/** Format stored WhatsApp digits into a clean readable display string */
export function formatWhatsAppDisplay(digits: string): string {
  const clean = sanitizeWhatsAppNumber(digits);
  if (!clean) return 'Not configured';
  if (/^8801\d{9}$/.test(clean)) {
    return `+880 ${clean.slice(3, 7)}-${clean.slice(7)}`;
  }
  return `+${clean}`;
}

/** Build a clean summary caption for direct WhatsApp register image delivery */
export function buildRegisterCaption(
  visitors: VisitorRecord[],
  selectedDate: string
): string {
  const insideCount = visitors.filter((v) => !v.outTime || !v.outTime.trim()).length;
  return [
    `*Maheen Accessories Ltd.*`,
    `Date: ${selectedDate}`,
    `Total Visitors: ${visitors.length} | Inside: ${insideCount} | Out: ${visitors.length - insideCount}`,
  ].join('\n');
}

/** Convert rendered register canvas directly to Full HD JPEG base64 data URL */
export function canvasToJpgDataUrl(
  canvas: HTMLCanvasElement,
  quality = 0.96
): string {
  return canvas.toDataURL('image/jpeg', quality);
}
