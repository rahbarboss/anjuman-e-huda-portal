import * as XLSX from 'xlsx';
import { Wing, WingProgram } from '../types';

export const ALL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const QUICK_TARGET_CLASSES = [
  'Aliya 1st Year',
  'Aliya 2nd Year',
  'Aliya 1st & 2nd Year',
  'Sanawiya Scholars',
  'Fazilat Final Year',
  'High School Scholars',
  'All Campus Scholars',
  'All Campus Students & Scholars',
  'General Public / Off-Campus',
];

export const VALID_STATUSES: Array<'Completed' | 'Upcoming' | 'Ongoing'> = [
  'Completed',
  'Upcoming',
  'Ongoing',
];

export interface ParsedProgramRow {
  rowKey: string;
  sourceRowNumber?: number;
  rawWingName: string;
  wingId: string;
  wingName: string;
  wingMatched: boolean;
  title: string;
  date: string;
  targetClass: string;
  academicYear: string;
  month: string;
  venue: string;
  status: 'Completed' | 'Upcoming' | 'Ongoing';
  description: string;
  errors: string[];
}

export function deriveMonthAndAcademicYear(dateStr: string): {
  month: string;
  academicYear: string;
} {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [yStr, mStr] = dateStr.split('-');
    const year = parseInt(yStr, 10);
    const monthNum = parseInt(mStr, 10);
    if (year > 1900 && monthNum >= 1 && monthNum <= 12) {
      const month = ALL_MONTHS[monthNum - 1];
      const academicYear =
        monthNum >= 7
          ? `${year}-${String(year + 1).slice(-2)}`
          : `${year - 1}-${String(year).slice(-2)}`;
      return { month, academicYear };
    }
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return {
    month: ALL_MONTHS[m - 1] || 'October',
    academicYear:
      m >= 7 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function normalizeDateValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';

  // JS Date object (when SheetJS cellDates: true)
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = raw.getMonth() + 1;
    const d = raw.getDate();
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  // Excel serial number (e.g., 46378)
  if (typeof raw === 'number' && isFinite(raw) && raw > 20000 && raw < 90000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y > 1900 && parsed.m >= 1 && parsed.d >= 1) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
  }

  const str = String(raw).trim();
  if (!str) return '';

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY (Indian / UK format shown in modal screenshot)
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    let d = parseInt(dmyMatch[1], 10);
    let m = parseInt(dmyMatch[2], 10);
    const y = parseInt(dmyMatch[3], 10);
    // If middle number > 12 and first <= 12, treat as MM/DD/YYYY
    if (m > 12 && d <= 12) {
      const tmp = d;
      d = m;
      m = tmp;
    }
    if (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // DD-MM-YY
  const dmyShortMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmyShortMatch) {
    const d = parseInt(dmyShortMatch[1], 10);
    const m = parseInt(dmyShortMatch[2], 10);
    const y = 2000 + parseInt(dmyShortMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // Named date fallback (e.g., "22 Dec 2026" or "Dec 22, 2026")
  const parsedDate = new Date(str);
  if (!isNaN(parsedDate.getTime()) && parsedDate.getFullYear() > 1900) {
    return `${parsedDate.getFullYear()}-${pad2(parsedDate.getMonth() + 1)}-${pad2(parsedDate.getDate())}`;
  }

  return '';
}

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function resolveWingMatch(
  rawName: string,
  wings: Wing[],
  fallbackWingId?: string
): { wingId: string; wingName: string; matched: boolean } {
  const cleaned = (rawName || '').trim();
  const norm = normalizeKey(cleaned);

  if (!norm && fallbackWingId) {
    if (fallbackWingId === 'core-committee') {
      return { wingId: 'core-committee', wingName: 'Core Committee', matched: true };
    }
    const foundFallback = wings.find((w) => w.id === fallbackWingId);
    if (foundFallback) {
      return { wingId: foundFallback.id, wingName: foundFallback.name, matched: true };
    }
  }

  if (!norm) {
    return { wingId: '', wingName: '', matched: false };
  }

  // Core Committee aliases
  if (
    norm === 'core committee' ||
    norm === 'core' ||
    norm === 'core commitee' ||
    norm === 'core comittee' ||
    norm === 'apex' ||
    norm === 'apex executive' ||
    norm === 'apex program' ||
    norm === 'central executive' ||
    norm === 'core committee apex executive' ||
    norm.includes('core comm') ||
    norm === 'executive council'
  ) {
    return { wingId: 'core-committee', wingName: 'Core Committee', matched: true };
  }

  const nonCoreWings = wings.filter((w) => w.id !== 'core-committee');

  // Exact match by id, name, or shortName
  for (const w of nonCoreWings) {
    if (
      w.id.toLowerCase() === cleaned.toLowerCase() ||
      normalizeKey(w.name) === norm ||
      normalizeKey(w.shortName || '') === norm
    ) {
      return { wingId: w.id, wingName: w.name, matched: true };
    }
  }

  // Match ignoring trailing "wing" / "club" words
  const stripSuffix = (v: string) =>
    normalizeKey(v).replace(/\b(wing|club|committee|council)\b/g, '').replace(/\s+/g, ' ').trim();
  const strippedInput = stripSuffix(norm);

  if (strippedInput) {
    for (const w of nonCoreWings) {
      if (stripSuffix(w.name) === strippedInput || stripSuffix(w.shortName || '') === strippedInput) {
        return { wingId: w.id, wingName: w.name, matched: true };
      }
    }
  }

  // Substring containment match
  for (const w of nonCoreWings) {
    const wNorm = normalizeKey(w.name);
    const sNorm = normalizeKey(w.shortName || '');
    const wStrip = stripSuffix(w.name);
    if (
      (wNorm && (norm.includes(wNorm) || wNorm.includes(norm))) ||
      (sNorm && (norm.includes(sNorm) || sNorm.includes(norm))) ||
      (wStrip && strippedInput && (strippedInput.includes(wStrip) || wStrip.includes(strippedInput)))
    ) {
      return { wingId: w.id, wingName: w.name, matched: true };
    }
  }

  return { wingId: '', wingName: cleaned, matched: false };
}

export function normalizeStatus(raw: unknown): 'Completed' | 'Upcoming' | 'Ongoing' {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('upcom') || s.includes('sched')) return 'Upcoming';
  if (s.includes('ongo') || s.includes('active')) return 'Ongoing';
  return 'Completed';
}

export function validateParsedRow(row: Omit<ParsedProgramRow, 'errors'>): string[] {
  const errors: string[] = [];
  if (!row.wingId || !row.wingMatched) {
    errors.push('Select valid Wing / Core Committee');
  }
  if (!row.title || !row.title.trim()) {
    errors.push('Program Name required');
  }
  if (!row.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
    errors.push('Valid Date required');
  }
  if (!row.targetClass || !row.targetClass.trim()) {
    errors.push('Category required');
  }
  return errors;
}

export function getCanonicalWingOptions(wings: Wing[]): Array<{ id: string; name: string; shortName: string }> {
  const nonCore = wings
    .filter((w) => w.id !== 'core-committee')
    .map((w) => ({ id: w.id, name: w.name, shortName: w.shortName || w.name }));
  return [
    { id: 'core-committee', name: 'Core Committee', shortName: 'Core Committee (Apex)' },
    ...nonCore,
  ];
}

export function downloadProgramExcelTemplate(wings: Wing[]): string {
  const options = getCanonicalWingOptions(wings);
  const firstWing = options.find((w) => w.id !== 'core-committee')?.name || 'ARABIC WING';
  const secondWing = options.filter((w) => w.id !== 'core-committee')[1]?.name || 'URDU WING';

  const sampleRows = [
    {
      'Wing / Core Committee': 'Core Committee',
      'Program Name': 'Annual General Body Meeting & Orientation',
      Date: '2026-12-22',
      Category: 'All Campus Students & Scholars',
      Venue: 'Central Secretariat Quadrangle',
      Status: 'Completed',
      Description: '',
    },
    {
      'Wing / Core Committee': firstWing,
      'Program Name': 'Language & Literature Workshop',
      Date: '2026-12-25',
      Category: 'Aliya 1st Year',
      Venue: 'Seminar Hall',
      Status: 'Completed',
      Description: '',
    },
    {
      'Wing / Core Committee': secondWing,
      'Program Name': 'Monthly Literary Circle',
      Date: '2026-12-28',
      Category: 'Sanawiya Scholars',
      Venue: '',
      Status: 'Upcoming',
      Description: '',
    },
  ];

  const wb = XLSX.utils.book_new();

  // Sheet 1: Main Upload Sheet
  const wsUpload = XLSX.utils.json_to_sheet(sampleRows, {
    header: [
      'Wing / Core Committee',
      'Program Name',
      'Date',
      'Category',
      'Venue',
      'Status',
      'Description',
    ],
  });
  wsUpload['!cols'] = [
    { wch: 26 },
    { wch: 42 },
    { wch: 14 },
    { wch: 30 },
    { wch: 26 },
    { wch: 14 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsUpload, 'Programs Upload');

  // Sheet 2: Exact Valid Wings & Core Committee Names
  const wingListRows = options.map((o, idx) => ({
    'Sr #': idx + 1,
    'Exact Name (Copy-Paste into Sheet 1)': o.name,
    'Short Name': o.shortName,
    Type: o.id === 'core-committee' ? 'Core Committee (Apex Executive)' : 'Specialized Wing',
  }));
  const wsWings = XLSX.utils.json_to_sheet(wingListRows);
  wsWings['!cols'] = [{ wch: 8 }, { wch: 36 }, { wch: 24 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsWings, 'Valid Wings List');

  // Sheet 3: Instructions & Sample Categories
  const instructionRows = [
    {
      Step: '1',
      Instruction: 'Sheet 1 ("Programs Upload") mein apne sabhi programs add karein. Sample rows ko hata ya edit kar sakte hain.',
      Example: 'Core Committee | Annual Meet | 2026-12-22 | All Campus Scholars',
    },
    {
      Step: '2',
      Instruction: '"Wing / Core Committee" column mein exact naam likhein (Sheet 2 "Valid Wings List" dekhein). Core Committee ke liye "Core Committee" likhein.',
      Example: firstWing,
    },
    {
      Step: '3',
      Instruction: 'Mandatory columns sirf 4 hain: Wing / Core Committee, Program Name, Date, aur Category. Venue/Status/Description optional hain.',
      Example: 'Date format: YYYY-MM-DD ya DD-MM-YYYY (e.g. 22-12-2026)',
    },
    {
      Step: '4',
      Instruction: 'File save karke Admin Panel > Excel Bulk Upload mein upload karein. Submit se pehle Preview mein edit bhi kar sakte hain.',
      Example: 'Categories: ' + QUICK_TARGET_CLASSES.slice(0, 5).join(', '),
    },
    {
      Step: 'Status Values',
      Instruction: 'Optional Status column mein inmein se koi likhein (blank chhodne par "Completed" set hoga):',
      Example: 'Completed, Upcoming, Ongoing',
    },
    ...QUICK_TARGET_CLASSES.map((cls, i) => ({
      Step: `Category ${i + 1}`,
      Instruction: 'Suggested Category / Target Class',
      Example: cls,
    })),
  ];
  const wsGuide = XLSX.utils.json_to_sheet(instructionRows);
  wsGuide['!cols'] = [{ wch: 16 }, { wch: 68 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Instructions & Categories');

  const fileName = 'Anjuman_Programs_Upload_Template.xlsx';
  XLSX.writeFile(wb, fileName);
  return fileName;
}

const MAX_IMPORT_ROWS = 500;

function pickColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  // First exact normalized match
  for (const cand of candidates) {
    const candNorm = normalizeKey(cand);
    const found = keys.find((k) => normalizeKey(k) === candNorm);
    if (found !== undefined) return row[found];
  }
  // Then partial match
  for (const cand of candidates) {
    const candNorm = normalizeKey(cand);
    const found = keys.find((k) => normalizeKey(k).includes(candNorm));
    if (found !== undefined) return row[found];
  }
  return undefined;
}

export async function parseProgramExcelFile(
  file: File,
  wings: Wing[],
  defaultWingId?: string
): Promise<{ rows: ParsedProgramRow[]; sheetName: string; totalRead: number; truncated: boolean }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

  // Prefer "Programs Upload" sheet if present, else first non-empty sheet
  const preferredSheet =
    wb.SheetNames.find((n) => normalizeKey(n).includes('upload')) ||
    wb.SheetNames.find((n) => normalizeKey(n).includes('program')) ||
    wb.SheetNames[0];

  if (!preferredSheet) {
    throw new Error('Excel file contains no worksheets.');
  }

  const ws = wb.Sheets[preferredSheet];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
    raw: true,
  });

  const nonEmpty = rawObjects.filter((obj) =>
    Object.values(obj).some((v) => String(v ?? '').trim() !== '')
  );

  const truncated = nonEmpty.length > MAX_IMPORT_ROWS;
  const sliced = nonEmpty.slice(0, MAX_IMPORT_ROWS);

  const rows: ParsedProgramRow[] = sliced.map((obj, idx) => {
    const rawWing = String(
      pickColumnValue(obj, [
        'wing / core committee',
        'wing or core committee',
        'core committee / wing',
        'wing name',
        'committee',
        'wing',
        'council',
        'type',
        'department',
      ]) ?? ''
    ).trim();

    const rawTitle = String(
      pickColumnValue(obj, [
        'program name',
        'program title',
        'event name',
        'program',
        'title',
        'name',
      ]) ?? ''
    ).trim();

    const rawDate = pickColumnValue(obj, [
      'event date',
      'program date',
      'date',
    ]);

    const rawCategory = String(
      pickColumnValue(obj, [
        'category / target class',
        'target class',
        'category',
        'audience',
        'class',
        'for',
      ]) ?? ''
    ).trim();

    const rawVenue = String(
      pickColumnValue(obj, ['venue', 'location', 'hall', 'place']) ?? ''
    ).trim();

    const rawStatus = pickColumnValue(obj, ['status', 'state']);
    const rawDesc = String(
      pickColumnValue(obj, ['description', 'report', 'notes', 'summary', 'highlights']) ?? ''
    ).trim();

    const wingMatch = resolveWingMatch(rawWing, wings, defaultWingId);
    const normalizedDate = normalizeDateValue(rawDate);
    const { month, academicYear } = deriveMonthAndAcademicYear(normalizedDate);

    const baseRow: Omit<ParsedProgramRow, 'errors'> = {
      rowKey: `row_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      sourceRowNumber: idx + 2,
      rawWingName: rawWing,
      wingId: wingMatch.wingId,
      wingName: wingMatch.wingName,
      wingMatched: wingMatch.matched,
      title: rawTitle,
      date: normalizedDate,
      targetClass: rawCategory,
      academicYear,
      month,
      venue: rawVenue,
      status: normalizeStatus(rawStatus),
      description: rawDesc,
    };

    return {
      ...baseRow,
      errors: validateParsedRow(baseRow),
    };
  });

  return {
    rows,
    sheetName: preferredSheet,
    totalRead: nonEmpty.length,
    truncated,
  };
}

export function buildWingProgramPayload(
  row: ParsedProgramRow
): Omit<WingProgram, 'id'> {
  const { month, academicYear } = deriveMonthAndAcademicYear(row.date);
  return {
    wingId: row.wingId,
    wingName: row.wingId === 'core-committee' ? 'Core Committee' : row.wingName,
    title: row.title.trim(),
    targetClass: row.targetClass.trim(),
    date: row.date,
    academicYear: row.academicYear || academicYear,
    month: row.month || month,
    venue: row.venue.trim(),
    description: row.description.trim(),
    status: row.status || 'Completed',
  };
}
