import * as XLSX from 'xlsx';
import type {
  ColumnMapping,
  GradeGroup,
  ImportPreviewRow,
  ParsedExcelSheet,
  ParsedExcelWorkbook,
  Student,
} from '../types/student';
import { normalizeArabicForMatch } from './arabicSort';
import {
  normalizeGenderValue,
  normalizeReligionValue,
  resolveStudentGender,
  resolveStudentReligion,
} from './statistics';
import {
  buildGradeGroups,
  computeSchoolSummaryReport,
  deriveStageFromGrade,
  getGradeLabel,
  normalizeGradeValue,
  resolveStudentGrade,
} from './grades';
import { normalizeStageValue } from './stages';

const NAME_HEADER_PATTERNS = [
  'الاسم بالكامل',
  'اسم الطالب',
  'الاسم الكامل',
  'الاسم رباعي',
  'الاسم ثلاثي',
  'الاسم',
  'اسم التلميذ',
  'اسم المتدرب',
  'الطالب',
  'student name',
  'full name',
  'name',
];

const GRADE_HEADER_PATTERNS = [
  'الصف الدراسي',
  'الصف',
  'السنة الدراسية',
  'السنه الدراسيه',
  'الصف / الفرقة',
  'grade',
  'grade level',
  'year',
];

const NUMBER_HEADER_PATTERNS = [
  'رقم الطالب',
  'رقم الجلوس',
  'الرقم الاكاديمي',
  'الرقم الجامعي',
  'كود الطالب',
  'الكود',
  'الرقم',
  'student number',
  'student id',
  'code',
  'id',
];

const CLASSROOM_HEADER_PATTERNS = [
  'الفصل / المجموعة',
  'الفصل',
  'المجموعة',
  'الشعبة',
  'القسم',
  'الفرقة',
  'classroom',
  'class',
  'group',
  'section',
];

const STAGE_HEADER_PATTERNS = [
  'المرحلة الدراسية',
  'المرحله الدراسيه',
  'المرحلة',
  'المرحله',
  'مرحلة دراسية',
  'education stage',
  'stage',
  'level',
];

const RELIGION_HEADER_PATTERNS = [
  'الديانة',
  'الديانه',
  'الدين',
  'ديانة',
  'ديانه',
  'religion',
];

const GENDER_HEADER_PATTERNS = [
  'النوع',
  'الجنس',
  'نوع الطالب',
  'بنون / بنات',
  'بنين / بنات',
  'بنين/بنات',
  'بنون/بنات',
  'gender',
  'sex',
];

const NOTES_HEADER_PATTERNS = [
  'ملاحظات',
  'بيانات اضافية',
  'تعليق',
  'notes',
  'remarks',
  'comment',
];

export const GRADE_STATS_FOOTER_MARKER = 'إحصائيات الكشف';
export const SCHOOL_SUMMARY_SHEET_NAME = 'التقرير الإجمالي للمدرسة';
const LEGACY_SUMMARY_MARKER = 'الملخص الإحصائي';

function cleanCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : '';
  }
  return String(val).trim();
}

function makeUniqueHeaders(rawHeaders: unknown[], colCount: number): string[] {
  const used = new Map<string, number>();
  const result: string[] = [];

  for (let i = 0; i < colCount; i++) {
    const raw = cleanCellValue(rawHeaders[i]);
    const base = raw || `العمود ${i + 1}`;
    const count = used.get(base) || 0;
    used.set(base, count + 1);
    result.push(count === 0 ? base : `${base} (${count + 1})`);
  }

  return result;
}

function isLikelyNameHeader(cellText: string): boolean {
  const norm = normalizeArabicForMatch(cellText);
  return (
    norm === 'الاسم بالكامل' ||
    norm === 'اسم الطالب' ||
    norm === 'الاسم الكامل' ||
    norm === 'الاسم' ||
    norm === 'student name' ||
    norm === 'full name' ||
    norm === 'name'
  );
}

function isStatisticsStopRow(rawRow: unknown[]): boolean {
  const cells = rawRow.map(cleanCellValue).filter(Boolean);
  if (cells.length === 0) return false;
  const firstNorm = normalizeArabicForMatch(cells[0]);
  if (
    firstNorm.startsWith(normalizeArabicForMatch(GRADE_STATS_FOOTER_MARKER)) ||
    firstNorm.startsWith(normalizeArabicForMatch(LEGACY_SUMMARY_MARKER))
  ) {
    return true;
  }
  const joined = cells.map(normalizeArabicForMatch).join(' ');
  if (
    joined.includes('عدد البنين') &&
    joined.includes('عدد البنات') &&
    joined.includes('اجمالي الطلاب')
  ) {
    return true;
  }
  return false;
}

/**
 * Finds the true student table header row, skipping school title banners or top summary blocks
 * (for example, when importing official school rosters or re-importing exported workbooks).
 */
function findStudentHeaderRowIndex(matrix: unknown[][]): number {
  const firstNonEmpty = matrix.findIndex(
    (row) => Array.isArray(row) && row.some((cell) => cleanCellValue(cell) !== '')
  );
  if (firstNonEmpty === -1) return -1;

  // Scan the first 12 rows to locate an explicit student name column header
  const scanLimit = Math.min(matrix.length, firstNonEmpty + 12);
  for (let i = firstNonEmpty; i < scanLimit; i++) {
    const row = matrix[i];
    if (!Array.isArray(row)) continue;
    const nonEmptyCount = row.filter((c) => cleanCellValue(c) !== '').length;
    if (nonEmptyCount < 1) continue;
    if (row.some((cell) => isLikelyNameHeader(cleanCellValue(cell)))) {
      return i;
    }
  }

  return firstNonEmpty;
}

/**
 * Reads an ArrayBuffer of an .xlsx or .xls workbook into normalized sheets with headers and row objects.
 * Automatically stops before bottom statistical footer blocks so summary rows are never imported as students.
 */
export function parseExcelBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): ParsedExcelWorkbook {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheets: ParsedExcelSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: '',
      blankrows: false,
      raw: false,
    });

    if (matrix.length === 0) continue;

    const headerRowIndex = findStudentHeaderRowIndex(matrix);
    if (headerRowIndex === -1) continue;

    const headerRow = matrix[headerRowIndex] || [];
    const dataMatrix = matrix.slice(headerRowIndex + 1);
    const maxCols = Math.max(
      headerRow.length,
      ...dataMatrix.map((r) => (Array.isArray(r) ? r.length : 0))
    );

    if (maxCols === 0) continue;

    const headers = makeUniqueHeaders(headerRow, maxCols);
    const rows: Record<string, string>[] = [];

    for (const rawRow of dataMatrix) {
      if (!Array.isArray(rawRow)) continue;
      if (isStatisticsStopRow(rawRow)) {
        break;
      }

      const record: Record<string, string> = {};
      let hasAnyValue = false;

      for (let colIdx = 0; colIdx < headers.length; colIdx++) {
        const val = cleanCellValue(rawRow[colIdx]);
        record[headers[colIdx]] = val;
        if (val !== '') hasAnyValue = true;
      }

      if (hasAnyValue) {
        rows.push(record);
      }
    }

    sheets.push({
      name: sheetName,
      headers,
      rows,
    });
  }

  if (sheets.length === 0) {
    throw new Error('لم يتم العثور على بيانات مقروءة داخل ملف Excel.');
  }

  return { fileName, sheets };
}

export async function parseExcelFile(file: File): Promise<ParsedExcelWorkbook> {
  const maxBytes = 10 * 1024 * 1024; // 10 MB safety limit
  if (file.size > maxBytes) {
    throw new Error('حجم الملف يتجاوز الحد المسموح (10 ميجابايت).');
  }

  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
    throw new Error('يرجى اختيار ملف Excel بصيغة XLSX أو XLS فقط.');
  }

  const buffer = await file.arrayBuffer();
  return parseExcelBuffer(buffer, file.name);
}

function matchHeader(headers: string[], patterns: string[], exclude: Set<string>): string {
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeArabicForMatch(h),
  }));

  for (const pattern of patterns) {
    const normPattern = normalizeArabicForMatch(pattern);
    const exact = normalizedHeaders.find(
      (h) => !exclude.has(h.raw) && h.norm === normPattern
    );
    if (exact) return exact.raw;
  }

  for (const pattern of patterns) {
    const normPattern = normalizeArabicForMatch(pattern);
    const partial = normalizedHeaders.find(
      (h) => !exclude.has(h.raw) && (h.norm.includes(normPattern) || normPattern.includes(h.norm))
    );
    if (partial) return partial.raw;
  }

  return '';
}

export function detectDefaultColumnMapping(
  headers: string[],
  sheetName = ''
): ColumnMapping {
  const used = new Set<string>();

  let fullNameColumn = matchHeader(headers, NAME_HEADER_PATTERNS, used);
  if (!fullNameColumn) {
    const firstNonSerial = headers.find((h) => {
      const n = normalizeArabicForMatch(h);
      return n !== 'م' && n !== '#' && n !== 'no' && n !== 'رقم تسلسلي' && n !== 'رقم الترتيب';
    });
    fullNameColumn = firstNonSerial || headers[0] || '';
  }
  if (fullNameColumn) used.add(fullNameColumn);

  const gradeColumn = matchHeader(headers, GRADE_HEADER_PATTERNS, used);
  if (gradeColumn) used.add(gradeColumn);

  const stageColumn = matchHeader(headers, STAGE_HEADER_PATTERNS, used);
  if (stageColumn) used.add(stageColumn);

  const studentNumberColumn = matchHeader(headers, NUMBER_HEADER_PATTERNS, used);
  if (studentNumberColumn) used.add(studentNumberColumn);

  const classroomColumn = matchHeader(headers, CLASSROOM_HEADER_PATTERNS, used);
  if (classroomColumn) used.add(classroomColumn);

  const religionColumn = matchHeader(headers, RELIGION_HEADER_PATTERNS, used);
  if (religionColumn) used.add(religionColumn);

  const genderColumn = matchHeader(headers, GENDER_HEADER_PATTERNS, used);
  if (genderColumn) used.add(genderColumn);

  const notesColumn = matchHeader(headers, NOTES_HEADER_PATTERNS, used);

  const inferredGradeFromSheet = normalizeGradeValue(sheetName);
  const inferredStageFromSheet = inferredGradeFromSheet
    ? deriveStageFromGrade(inferredGradeFromSheet)
    : normalizeStageValue(sheetName);

  return {
    fullNameColumn,
    studentNumberColumn,
    classroomColumn,
    gradeColumn,
    stageColumn,
    religionColumn,
    genderColumn,
    notesColumn,
    defaultGrade: inferredGradeFromSheet,
    defaultStage: inferredStageFromSheet,
    preserveExtraColumns: true,
  };
}

/**
 * Builds an import preview with duplicate detection against existing students and within the file.
 * Duplicates are scoped by grade + normalized Arabic name so identical names in different grades are permitted.
 */
export function buildImportPreview(
  sheet: ParsedExcelSheet,
  mapping: ColumnMapping,
  existingStudents: readonly Student[]
): ImportPreviewRow[] {
  if (!mapping.fullNameColumn) return [];

  const existingKeySet = new Set(
    existingStudents.map(
      (s) => `${resolveStudentGrade(s)}::${normalizeArabicForMatch(s.fullName)}`
    )
  );
  const seenInFile = new Set<string>();

  const mappedColumns = new Set(
    [
      mapping.fullNameColumn,
      mapping.studentNumberColumn,
      mapping.classroomColumn,
      mapping.gradeColumn,
      mapping.stageColumn,
      mapping.religionColumn,
      mapping.genderColumn,
      mapping.notesColumn,
    ].filter(Boolean)
  );

  const preview: ImportPreviewRow[] = [];

  sheet.rows.forEach((row, index) => {
    const fullName = (row[mapping.fullNameColumn] || '').trim().replace(/\s+/g, ' ');
    if (!fullName) return;

    const parsedGrade = mapping.gradeColumn
      ? normalizeGradeValue(row[mapping.gradeColumn])
      : '';
    const grade = parsedGrade || mapping.defaultGrade || '';

    const parsedStage = mapping.stageColumn
      ? normalizeStageValue(row[mapping.stageColumn])
      : '';
    const stage = grade
      ? deriveStageFromGrade(grade)
      : parsedStage || mapping.defaultStage || '';

    const normalizedKey = `${grade}::${normalizeArabicForMatch(fullName)}`;
    let duplicateStatus: ImportPreviewRow['duplicateStatus'] = 'none';
    let duplicateReason = '';

    if (existingKeySet.has(normalizedKey)) {
      duplicateStatus = 'existing';
      duplicateReason = 'موجود مسبقًا في نفس الصف';
    } else if (seenInFile.has(normalizedKey)) {
      duplicateStatus = 'in-file';
      duplicateReason = 'مكرر داخل ملف Excel';
    }

    seenInFile.add(normalizedKey);

    const extraFields: Record<string, string> = {};
    if (mapping.preserveExtraColumns) {
      for (const header of sheet.headers) {
        if (mappedColumns.has(header)) continue;
        const normHeader = normalizeArabicForMatch(header);
        if (normHeader === 'م' || normHeader === '#' || normHeader === 'رقم الترتيب') continue;
        const cellVal = (row[header] || '').trim();
        if (cellVal !== '') {
          extraFields[header] = cellVal;
        }
      }
    }

    preview.push({
      rowIndex: index + 2,
      fullName,
      studentNumber: mapping.studentNumberColumn
        ? (row[mapping.studentNumberColumn] || '').trim()
        : '',
      classroom: mapping.classroomColumn
        ? (row[mapping.classroomColumn] || '').trim()
        : '',
      grade,
      stage,
      religion: mapping.religionColumn
        ? normalizeReligionValue(row[mapping.religionColumn])
        : '',
      gender: mapping.genderColumn
        ? normalizeGenderValue(row[mapping.genderColumn])
        : '',
      notes: mapping.notesColumn ? (row[mapping.notesColumn] || '').trim() : '',
      extraFields,
      duplicateStatus,
      duplicateReason,
      selected: duplicateStatus === 'none',
    });
  });

  return preview;
}

function sanitizeSheetName(rawName: string, usedNames: Set<string>): string {
  const cleaned = rawName.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'كشف';
  let candidate = cleaned;
  let suffix = 2;
  while (usedNames.has(candidate)) {
    const suffixStr = ` (${suffix})`;
    candidate = `${cleaned.slice(0, 31 - suffixStr.length)}${suffixStr}`;
    suffix++;
  }
  usedNames.add(candidate);
  return candidate;
}

function buildGradeWorksheet(group: GradeGroup): XLSX.WorkSheet {
  const extraKeys: string[] = [];
  const extraKeySet = new Set<string>();
  for (const student of group.students) {
    for (const key of Object.keys(student.extraFields || {})) {
      if (!extraKeySet.has(key)) {
        extraKeySet.add(key);
        extraKeys.push(key);
      }
    }
  }

  const headers = [
    'م',
    'الاسم بالكامل',
    'الصف الدراسي',
    'النوع',
    'الديانة',
    'رقم الطالب',
    'الفصل / المجموعة',
    'ملاحظات',
    ...extraKeys,
  ];

  const titleBanner = `مدرسة الصفوة الخاصة — العام الدراسي 2026–2027 — ${group.label}`;

  const studentRows: (string | number)[][] = group.students.map((student) => [
    student.gradeOrderNumber,
    student.fullName,
    getGradeLabel(student.grade),
    resolveStudentGender(student) || '',
    resolveStudentReligion(student) || '',
    student.studentNumber || '',
    student.classroom || '',
    student.notes || '',
    ...extraKeys.map((key) => student.extraFields?.[key] || ''),
  ]);

  const footerRows: (string | number)[][] = [
    [],
    [GRADE_STATS_FOOTER_MARKER],
    ['عدد البنين', 'عدد البنات', 'عدد المسلمين', 'عدد المسيحيين', 'إجمالي الطلاب'],
    [
      group.statistics.boys,
      group.statistics.girls,
      group.statistics.muslims,
      group.statistics.christians,
      group.statistics.total,
    ],
  ];

  const sheetData: (string | number)[][] = [
    [titleBanner],
    headers,
    ...studentRows,
    ...footerRows,
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  const footerTitleRowIndex = 2 + studentRows.length + 1;
  worksheet['!views'] = [{ RTL: true }];
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(headers.length - 1, 4) } },
    { s: { r: footerTitleRowIndex, c: 0 }, e: { r: footerTitleRowIndex, c: 4 } },
  ];

  const totalCols = Math.max(headers.length, 5);
  worksheet['!cols'] = Array.from({ length: totalCols }, (_, colIndex) => {
    const headerLen = String(headers[colIndex] ?? '').length;
    const footerLabelLen = String(footerRows[2][colIndex] ?? '').length;
    const maxDataLen = Math.max(
      headerLen,
      footerLabelLen,
      ...studentRows.map((r) => String(r[colIndex] ?? '').length)
    );
    const minWidth = colIndex === 0 ? 12 : colIndex === 1 ? 28 : 16;
    return { wch: Math.min(48, Math.max(minWidth, maxDataLen + 4)) };
  });

  return worksheet;
}

function buildSchoolSummaryWorksheet(students: readonly Student[]): XLSX.WorkSheet {
  const report = computeSchoolSummaryReport(students);

  const rows: (string | number)[][] = [
    ['مدرسة الصفوة الخاصة — التقرير الإجمالي لأعداد الطلاب للعام الدراسي 2026–2027'],
    ['الصف الدراسي / المرحلة', 'عدد البنين', 'عدد البنات', 'عدد المسلمين', 'عدد المسيحيين', 'إجمالي الطلاب'],
  ];

  for (const stageRow of report.stages) {
    for (const gradeItem of stageRow.grades) {
      rows.push([
        gradeItem.grade,
        gradeItem.statistics.boys,
        gradeItem.statistics.girls,
        gradeItem.statistics.muslims,
        gradeItem.statistics.christians,
        gradeItem.statistics.total,
      ]);
    }
    rows.push([
      `إجمالي ${stageRow.stage}`,
      stageRow.subtotal.boys,
      stageRow.subtotal.girls,
      stageRow.subtotal.muslims,
      stageRow.subtotal.christians,
      stageRow.subtotal.total,
    ]);
  }

  if (report.unspecifiedGradeStats.total > 0) {
    rows.push([
      'صف غير محدد',
      report.unspecifiedGradeStats.boys,
      report.unspecifiedGradeStats.girls,
      report.unspecifiedGradeStats.muslims,
      report.unspecifiedGradeStats.christians,
      report.unspecifiedGradeStats.total,
    ]);
  }

  rows.push([]);
  rows.push([
    'الإجمالي العام للمدرسة',
    report.grandTotal.boys,
    report.grandTotal.girls,
    report.grandTotal.muslims,
    report.grandTotal.christians,
    report.grandTotal.total,
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!views'] = [{ RTL: true }];
  worksheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];
  worksheet['!cols'] = [
    { wch: 30 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
  ];

  return worksheet;
}

/**
 * Builds an RTL XLSX workbook where:
 * - Every populated grade level is placed in its own dedicated worksheet (e.g., KG1, KG2, الصف الأول الابتدائي...)
 *   with independent alphabetical numbering starting strictly from 1 and a bottom statistics summary table.
 * - Includes a dedicated School Summary sheet ("التقرير الإجمالي للمدرسة") with all 11 grades, 3 stage subtotals, and school total.
 */
export function buildStudentsWorkbook(
  students: readonly Student[],
  options?: { includeSchoolSummary?: boolean }
): XLSX.WorkBook {
  const includeSummary = options?.includeSchoolSummary ?? true;
  const gradeGroups = buildGradeGroups(students);
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };

  const usedNames = new Set<string>();

  for (const group of gradeGroups) {
    const ws = buildGradeWorksheet(group);
    const sheetName = sanitizeSheetName(group.label, usedNames);
    XLSX.utils.book_append_sheet(workbook, ws, sheetName);
  }

  if (includeSummary || gradeGroups.length === 0) {
    const summaryWs = buildSchoolSummaryWorksheet(students);
    const summaryName = sanitizeSheetName(SCHOOL_SUMMARY_SHEET_NAME, usedNames);
    XLSX.utils.book_append_sheet(workbook, summaryWs, summaryName);
  }

  return workbook;
}

export function exportStudentsToExcel(
  students: readonly Student[],
  filePrefix = 'قوائم-طلاب-مدرسة-الصفوة-2026-2027'
): void {
  const workbook = buildStudentsWorkbook(students, { includeSchoolSummary: true });
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filePrefix}-${dateStamp}.xlsx`);
}

export function exportSingleGradeToExcel(group: GradeGroup): void {
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  const ws = buildGradeWorksheet(group);
  const usedNames = new Set<string>();
  XLSX.utils.book_append_sheet(workbook, ws, sanitizeSheetName(group.label, usedNames));
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeFile = group.label.replace(/\s+/g, '-');
  XLSX.writeFile(workbook, `كشف-${safeFile}-${dateStamp}.xlsx`);
}
