import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  EducationStageValue,
  GradeGroup,
  GradeLevel,
  GradeLevelValue,
  NumberedStudent,
  PrintOptions,
  StorageBackendMode,
  Student,
  StudentInput,
} from './types/student';
import {
  compareArabicNames,
  getArabicInitialLetter,
  matchesArabicSearch,
  sortStudentsAlphabetically,
} from './utils/arabicSort';
import { exportSingleGradeToExcel, exportStudentsToExcel } from './utils/excel';
import {
  bulkImportStudents,
  createStudent,
  detectStorageBackend,
  fetchAllStudents,
  loginWithPasscode,
  removeStudent,
  updateStudent,
} from './services/studentRepository';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { StudentFormModal } from './components/StudentFormModal';
import { ImportExcelModal } from './components/ImportExcelModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { PrintableRoster } from './components/PrintableRoster';
import { ClassroomsView } from './components/ClassroomsView';
import { DeploymentGuideView } from './components/DeploymentGuideView';
import { PasscodeLoginModal } from './components/PasscodeLoginModal';
import { StatisticsBar } from './components/StatisticsBar';
import { SchoolSummaryReportView } from './components/SchoolSummaryReportView';
import {
  computeStudentStatistics,
  resolveStudentGender,
  resolveStudentReligion,
} from './utils/statistics';
import {
  buildGradeGroups,
  buildGradeNumberMap,
  computeGradeCounts,
  deriveStageFromGrade,
  getGradeLabel,
  GRADE_DEFINITIONS,
  isGradeLevelValue,
  resolveStudentGrade,
} from './utils/grades';
import {
  computeStageCounts,
  EDUCATION_STAGES,
  isEducationStageValue,
} from './utils/stages';

type ActiveTab = 'students' | 'summary' | 'classrooms' | 'deploy';
type StageFilterValue = 'all' | EducationStageValue;
type GradeFilterValue = 'all' | GradeLevelValue | '__unspecified__';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('students');
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  const [backendMode, setBackendMode] = useState<StorageBackendMode>('local-indexeddb');
  const [authRequired, setAuthRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState<StageFilterValue>('all');
  const [selectedGrade, setSelectedGrade] = useState<GradeFilterValue>('all');
  const [selectedClassroom, setSelectedClassroom] = useState('');
  const [selectedLetter, setSelectedLetter] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  const [printOptions, setPrintOptions] = useState<PrintOptions>({
    reportTitle: 'مدرسة الصفوة الخاصة — قوائم أسماء الطلاب',
    subtitle: 'العام الدراسي 2026–2027',
    scope: 'all',
    includeNotes: false,
    includeSignatureLine: true,
    pageBreakBetweenGrades: true,
  });

  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNoticeMessage(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMessage('');
    }, 4500);
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchAllStudents();
      setStudents(sortStudentsAlphabetically(list));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة الطلاب.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      const status = await detectStorageBackend();
      if (!active) return;

      setBackendMode(status.mode);
      setAuthRequired(status.authRequired);
      setAuthenticated(status.authenticated);

      if (status.authenticated) {
        await loadStudents();
      } else {
        setLoading(false);
      }
    };
    void init();

    return () => {
      active = false;
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, [loadStudents]);

  const sortedStudents = useMemo(
    () => sortStudentsAlphabetically(students),
    [students]
  );

  // Official 11 independent grade groups — each strictly numbered 1..N in Arabic alphabetical order
  const allGradeGroups = useMemo(
    () => buildGradeGroups(sortedStudents),
    [sortedStudents]
  );

  const gradeCounts = useMemo(
    () => computeGradeCounts(sortedStudents),
    [sortedStudents]
  );

  const stageCounts = useMemo(
    () => computeStageCounts(sortedStudents),
    [sortedStudents]
  );

  const classrooms = useMemo(() => {
    const set = new Set<string>();
    for (const s of sortedStudents) {
      if (s.classroom.trim()) {
        set.add(s.classroom.trim());
      }
    }
    return Array.from(set).sort(compareArabicNames);
  }, [sortedStudents]);

  const visibleGradeTabs = useMemo(() => {
    if (selectedStage === 'all') return GRADE_DEFINITIONS;
    return GRADE_DEFINITIONS.filter((def) => def.stage === selectedStage);
  }, [selectedStage]);

  const filteredWithoutLetterGroups = useMemo<GradeGroup[]>(() => {
    return allGradeGroups
      .filter((group) => {
        if (selectedGrade === '__unspecified__') return group.grade === '';
        if (selectedGrade !== 'all') return group.grade === selectedGrade;
        if (selectedStage !== 'all') return group.stage === selectedStage;
        return true;
      })
      .map((group) => {
        const filteredStudents = group.students.filter((student) => {
          if (selectedClassroom && student.classroom.trim() !== selectedClassroom) {
            return false;
          }
          if (searchQuery.trim() && !matchesArabicSearch(student, searchQuery)) {
            return false;
          }
          return true;
        });
        return {
          ...group,
          students: filteredStudents,
          statistics: computeStudentStatistics(filteredStudents),
        };
      })
      .filter((group) => group.students.length > 0);
  }, [allGradeGroups, selectedStage, selectedGrade, selectedClassroom, searchQuery]);

  const availableLetters = useMemo(() => {
    const letters: string[] = [];
    const seen = new Set<string>();
    for (const group of filteredWithoutLetterGroups) {
      for (const student of group.students) {
        const letter = getArabicInitialLetter(student.fullName);
        if (!seen.has(letter)) {
          seen.add(letter);
          letters.push(letter);
        }
      }
    }
    return letters.sort(compareArabicNames);
  }, [filteredWithoutLetterGroups]);

  const displayedGradeGroups = useMemo<GradeGroup[]>(() => {
    if (!selectedLetter) return filteredWithoutLetterGroups;
    return filteredWithoutLetterGroups
      .map((group) => {
        const letterFiltered = group.students.filter(
          (s) => getArabicInitialLetter(s.fullName) === selectedLetter
        );
        return {
          ...group,
          students: letterFiltered,
          statistics: computeStudentStatistics(letterFiltered),
        };
      })
      .filter((group) => group.students.length > 0);
  }, [filteredWithoutLetterGroups, selectedLetter]);

  const displayedStudents = useMemo<NumberedStudent[]>(
    () => displayedGradeGroups.flatMap((g) => g.students),
    [displayedGradeGroups]
  );

  useEffect(() => {
    if (selectedLetter && !availableLetters.includes(selectedLetter)) {
      setSelectedLetter('');
    }
  }, [availableLetters, selectedLetter]);

  const highlightStudentRow = useCallback((id: string) => {
    setHighlightedId(id);
    window.setTimeout(() => {
      const el = rowRefs.current.get(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
    window.setTimeout(() => {
      setHighlightedId((prev) => (prev === id ? null : prev));
    }, 2400);
  }, []);

  const handlePasscodeLogin = async (passcode: string) => {
    await loginWithPasscode(passcode);
    setAuthenticated(true);
    await loadStudents();
  };

  const handleSelectStageTab = (stage: StageFilterValue) => {
    setSelectedStage(stage);
    setSelectedGrade('all');
  };

  const handleSelectGradeTab = (grade: GradeFilterValue) => {
    setSelectedGrade(grade);
    if (grade !== 'all' && grade !== '__unspecified__') {
      const parentStage = deriveStageFromGrade(grade);
      if (parentStage) setSelectedStage(parentStage);
    }
  };

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setIsFormOpen(true);
    setActiveTab('students');
  };

  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setIsFormOpen(true);
  };

  const handleSaveStudent = async (input: StudentInput) => {
    if (editingStudent) {
      const oldGrade = resolveStudentGrade(editingStudent);
      const updated = await updateStudent(editingStudent, input);
      const nextList = sortStudentsAlphabetically(
        students.map((s) => (s.id === updated.id ? updated : s))
      );
      setStudents(nextList);

      const newGrade = resolveStudentGrade(updated);
      const numberMap = buildGradeNumberMap(nextList);
      const newRank = numberMap.get(updated.id) ?? 1;

      if (oldGrade !== newGrade) {
        showNotice(
          `تم نقل "${updated.fullName}" إلى ${getGradeLabel(newGrade)} وإعادة ترقيم الصفين تلقائيًا — الرقم الجديد: ${newRank}.`
        );
      } else {
        showNotice(
          `تم تحديث "${updated.fullName}" (${getGradeLabel(newGrade)}) وإعادة الترقيم — الرقم: ${newRank}.`
        );
      }
      highlightStudentRow(updated.id);
    } else {
      const created = await createStudent(input);
      const nextList = sortStudentsAlphabetically([...students, created]);
      setStudents(nextList);

      const createdGrade = resolveStudentGrade(created);
      const numberMap = buildGradeNumberMap(nextList);
      const newRank = numberMap.get(created.id) ?? 1;

      showNotice(
        `تمت إضافة "${created.fullName}" في ${getGradeLabel(createdGrade)} بالترتيب الأبجدي رقم ${newRank}.`
      );
      highlightStudentRow(created.id);
    }
  };

  const handleDeleteStudent = async (student: Student) => {
    await removeStudent(student.id);
    setStudents((prev) => prev.filter((s) => s.id !== student.id));
    showNotice(
      `تم حذف "${student.fullName}" وإعادة ترقيم ${getGradeLabel(resolveStudentGrade(student))} تلقائيًا.`
    );
  };

  const handleBulkImport = async (inputs: StudentInput[]) => {
    const imported = await bulkImportStudents(inputs);
    setStudents((prev) => sortStudentsAlphabetically([...prev, ...imported]));
    showNotice(
      `تم استيراد ${imported.length} طالب وترتيب وترقيم كل صف دراسي بدءًا من الرقم 1.`
    );
  };

  const hasActiveFilters = Boolean(
    selectedStage !== 'all' ||
      selectedGrade !== 'all' ||
      searchQuery.trim() ||
      selectedClassroom ||
      selectedLetter
  );

  const handleExportExcel = () => {
    const listToExport = hasActiveFilters ? displayedStudents : sortedStudents;

    if (listToExport.length === 0) {
      setErrorMessage('لا توجد بيانات طلاب لتصديرها.');
      return;
    }

    if (displayedGradeGroups.length === 1 && selectedGrade !== 'all' && selectedGrade !== '__unspecified__') {
      exportSingleGradeToExcel(displayedGradeGroups[0]);
      showNotice(
        `تم تصدير كشف ${displayedGradeGroups[0].label} (${displayedGradeGroups[0].students.length} طالب) بترقيم أبجدي وإحصائيات الصف.`
      );
      return;
    }

    exportStudentsToExcel(listToExport);
    showNotice(
      `تم تصدير ${listToExport.length} طالب في ملف Excel (ورقة مستقلة لكل صف + التقرير الإجمالي للمدرسة).`
    );
  };

  const handleExportSingleGrade = (group: GradeGroup) => {
    exportSingleGradeToExcel(group);
    showNotice(`تم تصدير كشف ${group.label} (${group.students.length} طالب) إلى ملف Excel.`);
  };

  const handleOpenPrintForGrade = (grade: GradeLevel) => {
    if (grade) {
      setPrintOptions((prev) => ({
        ...prev,
        scope: grade,
      }));
    } else {
      setPrintOptions((prev) => ({
        ...prev,
        scope: 'current',
      }));
    }
    setIsPrintOpen(true);
  };

  const handleOpenPrintSchoolSummary = () => {
    setPrintOptions((prev) => ({
      ...prev,
      scope: 'school-summary',
    }));
    setIsPrintOpen(true);
  };

  const handleOpenGeneralPrint = () => {
    const defaultScope =
      selectedGrade !== 'all' && selectedGrade !== '__unspecified__'
        ? selectedGrade
        : selectedStage !== 'all'
          ? selectedStage
          : hasActiveFilters
            ? 'current'
            : 'all';
    setPrintOptions((prev) => ({
      ...prev,
      scope: defaultScope,
    }));
    setIsPrintOpen(true);
  };

  const handleTriggerPrint = () => {
    setIsPrintOpen(false);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const printableGradeGroups = useMemo<GradeGroup[]>(() => {
    if (printOptions.scope === 'school-summary') {
      return [];
    }
    if (printOptions.scope === 'all') {
      return allGradeGroups;
    }
    if (printOptions.scope === 'current') {
      return displayedGradeGroups;
    }
    if (isGradeLevelValue(printOptions.scope)) {
      return allGradeGroups.filter((g) => g.grade === printOptions.scope);
    }
    if (isEducationStageValue(printOptions.scope)) {
      return allGradeGroups.filter((g) => g.stage === printOptions.scope);
    }
    return allGradeGroups;
  }, [printOptions.scope, allGradeGroups, displayedGradeGroups]);

  const liveStats = useMemo(
    () => computeStudentStatistics(displayedStudents),
    [displayedStudents]
  );

  const printableStats = useMemo(() => {
    if (printOptions.scope === 'school-summary') {
      return computeStudentStatistics(sortedStudents);
    }
    return computeStudentStatistics(printableGradeGroups.flatMap((g) => g.students));
  }, [printOptions.scope, printableGradeGroups, sortedStudents]);

  const activeScopeLabel = useMemo(() => {
    if (selectedGrade !== 'all' && selectedGrade !== '__unspecified__') {
      return selectedClassroom ? `${selectedGrade} — ${selectedClassroom}` : selectedGrade;
    }
    if (selectedGrade === '__unspecified__') {
      return 'صف غير محدد';
    }
    if (selectedStage !== 'all') {
      return selectedClassroom ? `${selectedStage} — ${selectedClassroom}` : selectedStage;
    }
    return selectedClassroom;
  }, [selectedGrade, selectedStage, selectedClassroom]);

  const defaultFormGrade: GradeLevel =
    selectedGrade !== 'all' && selectedGrade !== '__unspecified__'
      ? selectedGrade
      : selectedStage === 'رياض الأطفال'
        ? 'KG1'
        : selectedStage === 'المرحلة الإعدادية'
          ? 'الصف الأول الإعدادي'
          : 'الصف الأول الابتدائي';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 single-line zones */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-md"
          >
            <img
              src="/icon.svg"
              alt=""
              className="h-7 w-7 rounded-md shrink-0"
              aria-hidden="true"
            />
            <span>سجل الطلاب الأبجدي</span>
          </button>

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'students'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              كشوف الصفوف
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'summary'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              التقرير الإجمالي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('classrooms')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'classrooms'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              الفصول
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('deploy')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'deploy'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              دليل النشر
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleOpenAddModal}
              disabled={!authenticated}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3.5 sm:px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>إضافة طالب</span>
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-slate-100 bg-white px-4">
          <nav
            aria-label="تنقل الهاتف"
            className="flex items-center gap-5 overflow-x-auto text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`py-2.5 whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'students'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              كشوف الصفوف
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`py-2.5 whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'summary'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              التقرير الإجمالي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('classrooms')}
              className={`py-2.5 whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'classrooms'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              الفصول
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('deploy')}
              className={`py-2.5 whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'deploy'
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              دليل النشر
            </button>
          </nav>
        </div>
      </header>

      <main className="no-print mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {authRequired && !authenticated ? (
          <PasscodeLoginModal onLogin={handlePasscodeLogin} />
        ) : activeTab === 'deploy' ? (
          <DeploymentGuideView backendMode={backendMode} />
        ) : activeTab === 'summary' ? (
          <SchoolSummaryReportView
            students={sortedStudents}
            onSelectGrade={(grade) => {
              handleSelectGradeTab(grade);
              setActiveTab('students');
            }}
            onPrintGrade={(grade) => handleOpenPrintForGrade(grade)}
            onPrintSchoolSummary={handleOpenPrintSchoolSummary}
          />
        ) : activeTab === 'classrooms' ? (
          <ClassroomsView
            students={sortedStudents}
            onSelectClassroom={(cls) => {
              setSelectedClassroom(cls);
              setSelectedStage('all');
              setSelectedGrade('all');
              setActiveTab('students');
            }}
          />
        ) : (
          <div className="space-y-5">
            {/* Title & Unboxed Summary Metadata */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  قوائم أسماء الطلاب — مدرسة الصفوة الخاصة
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 tabular-nums">
                  <span>العام الدراسي 2026–2027</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    إجمالي الطلاب:{' '}
                    <strong className="font-semibold text-slate-900">
                      {sortedStudents.length}
                    </strong>
                  </span>
                  {hasActiveFilters && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        المعروض حاليًا:{' '}
                        <strong className="font-semibold text-teal-800">
                          {displayedStudents.length}
                        </strong>
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>11 صفًا بترقيم أبجدي مستقل يبدأ من 1</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                  <span>استيراد Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={sortedStudents.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-45 whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Download className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                  <span>تصدير Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenGeneralPrint}
                  disabled={sortedStudents.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-45 whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Printer className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />
                  <span>طباعة / PDF</span>
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage('')}
                  className="rounded p-1 text-red-700 hover:bg-red-100"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {noticeMessage && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>{noticeMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNoticeMessage('')}
                  className="rounded p-1 text-emerald-800 hover:bg-emerald-100"
                  aria-label="إغلاق الإشعار"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Automatic Live Statistics Section */}
            <StatisticsBar
              stats={liveStats}
              isFiltered={hasActiveFilters}
              classroomLabel={activeScopeLabel}
            />

            {/* Stage + 11 Independent Grades Selector Surface */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div
                role="tablist"
                aria-label="تصفية حسب المرحلة الدراسية"
                className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50/70 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedStage === 'all' && selectedGrade === 'all'}
                  onClick={() => handleSelectStageTab('all')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                    selectedStage === 'all' && selectedGrade === 'all'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                  }`}
                >
                  <span>جميع المراحل</span>
                  <span className="font-mono-num opacity-85">({stageCounts.total})</span>
                </button>

                {EDUCATION_STAGES.map((stageName) => (
                  <button
                    key={stageName}
                    type="button"
                    role="tab"
                    aria-selected={selectedStage === stageName && selectedGrade === 'all'}
                    onClick={() => handleSelectStageTab(stageName)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                      selectedStage === stageName && selectedGrade === 'all'
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                    }`}
                  >
                    <span>{stageName}</span>
                    <span className="font-mono-num opacity-85">
                      ({stageCounts.byStage[stageName]})
                    </span>
                  </button>
                ))}
              </div>

              {/* 11 Independent Grade Level Tabs */}
              <div
                role="tablist"
                aria-label="تصفية حسب الصف الدراسي"
                className="flex items-center gap-1.5 overflow-x-auto p-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedGrade === 'all'}
                  onClick={() => setSelectedGrade('all')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    selectedGrade === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>كل صفوف العرض</span>
                </button>

                {visibleGradeTabs.map((def) => {
                  const count = gradeCounts.byGrade[def.grade];
                  const isActive = selectedGrade === def.grade;
                  return (
                    <button
                      key={def.grade}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectGradeTab(def.grade)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                        isActive
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span>{def.shortLabel}</span>
                      <span className="font-mono-num opacity-80">({count})</span>
                    </button>
                  );
                })}

                {gradeCounts.unspecified > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedGrade === '__unspecified__'}
                    onClick={() => setSelectedGrade('__unspecified__')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                      selectedGrade === '__unspecified__'
                        ? 'bg-amber-700 text-white'
                        : 'text-amber-800 hover:bg-amber-50'
                    }`}
                  >
                    <span>غير محدد الصف</span>
                    <span className="font-mono-num">({gradeCounts.unspecified})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Main single-elevation register surface */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {/* Search & Classroom Filter Bar */}
              <div className="border-b border-slate-200 p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث فوريًا بالاسم بالكامل أو الصف الدراسي أو النوع أو الديانة أو الكود..."
                    aria-label="البحث الفوري في سجل الطلاب"
                    className="block w-full rounded-lg border border-slate-300 bg-white pr-10 pl-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      aria-label="مسح البحث"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {classrooms.length > 0 && (
                  <div className="sm:w-52 shrink-0">
                    <select
                      aria-label="تصفية حسب الفصل أو المجموعة"
                      value={selectedClassroom}
                      onChange={(e) => setSelectedClassroom(e.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                    >
                      <option value="">جميع الفصول</option>
                      {classrooms.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStage('all');
                      setSelectedGrade('all');
                      setSearchQuery('');
                      setSelectedClassroom('');
                      setSelectedLetter('');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[42px]"
                  >
                    إعادة التصفية
                  </button>
                )}
              </div>

              {/* Interactive Arabic Alphabet Filter Strip */}
              {availableLetters.length > 1 && (
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2 flex items-center gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedLetter('')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                      selectedLetter === ''
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    الكل
                  </button>
                  {availableLetters.map((letter) => (
                    <button
                      key={letter}
                      type="button"
                      onClick={() =>
                        setSelectedLetter((prev) => (prev === letter ? '' : letter))
                      }
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                        selectedLetter === letter
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
                      }`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              )}

              {/* Loading Skeleton State */}
              {loading ? (
                <div className="divide-y divide-slate-100" aria-busy="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                      <div className="h-4 w-8 rounded bg-slate-200" />
                      <div className="h-4 flex-1 max-w-xs rounded bg-slate-200" />
                      <div className="hidden sm:block h-4 w-24 rounded bg-slate-100" />
                      <div className="hidden sm:block h-4 w-28 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : sortedStudents.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900">
                    السجل فارغ حاليًا
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-600">
                    أضف أول طالب وحدد صفه الدراسي (من KG1 حتى الصف الثالث الإعدادي) أو استورد قوائم Excel، وسيتم ترتيب وترقيم كل صف أبجديًا بدءًا من الرقم 1 مع حساب الإحصائيات تلقائيًا.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenAddModal}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap min-h-[44px]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>إضافة أول طالب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsImportOpen(true)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap min-h-[44px]"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      <span>استيراد من Excel</span>
                    </button>
                  </div>
                </div>
              ) : displayedGradeGroups.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="text-base font-semibold text-slate-900">
                    لا توجد نتائج مطابقة للبحث أو الصف المحدد
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    يمكنك إضافة طالب جديد في هذا الصف أو إعادة التصفية لعرض جميع الصفوف.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenAddModal}
                      className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                    >
                      إضافة طالب في {selectedGrade !== 'all' && selectedGrade !== '__unspecified__' ? selectedGrade : 'السجل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStage('all');
                        setSelectedGrade('all');
                        setSearchQuery('');
                        setSelectedClassroom('');
                        setSelectedLetter('');
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      عرض جميع الطلاب ({sortedStudents.length})
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y-2 divide-slate-200">
                  {displayedGradeGroups.map((group) => {
                    const totalInGrade =
                      group.grade === ''
                        ? gradeCounts.unspecified
                        : gradeCounts.byGrade[group.grade];

                    return (
                      <div key={group.label}>
                        {/* Independent Grade Roster Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <h2 className="font-bold text-slate-900">{group.label}</h2>
                            {group.stage && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="text-xs text-slate-600">{group.stage}</span>
                              </>
                            )}
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs text-slate-600 tabular-nums">
                              إجمالي الصف:{' '}
                              <strong className="font-semibold text-teal-800">
                                {totalInGrade}
                              </strong>
                            </span>
                            {group.students.length !== totalInGrade && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="text-xs text-slate-600 tabular-nums">
                                  المطابق للبحث: {group.students.length}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleExportSingleGrade(group)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[34px]"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>تصدير الصف</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPrintForGrade(group.grade)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[34px]"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>طباعة الكشف</span>
                            </button>
                          </div>
                        </div>

                        {/* Desktop Data Table (independent 1..N numbering per grade) */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                            <thead className="bg-white text-xs font-semibold text-slate-600 border-b border-slate-200">
                              <tr>
                                <th scope="col" className="w-14 px-4 py-2.5 text-center">
                                  م
                                </th>
                                <th scope="col" className="px-4 py-2.5">
                                  الاسم بالكامل
                                </th>
                                <th scope="col" className="w-24 px-4 py-2.5 text-center">
                                  النوع
                                </th>
                                <th scope="col" className="w-24 px-4 py-2.5 text-center">
                                  الديانة
                                </th>
                                <th scope="col" className="w-28 px-4 py-2.5">
                                  رقم الطالب
                                </th>
                                <th scope="col" className="w-32 px-4 py-2.5">
                                  الفصل
                                </th>
                                <th scope="col" className="w-24 px-4 py-2.5 text-left">
                                  الإجراءات
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {group.students.map((student) => {
                                const isHighlighted = highlightedId === student.id;
                                const extraEntries = Object.entries(student.extraFields || {});
                                const resolvedGender = resolveStudentGender(student);
                                const resolvedReligion = resolveStudentReligion(student);
                                return (
                                  <tr
                                    key={student.id}
                                    ref={(el) => {
                                      if (el) rowRefs.current.set(student.id, el);
                                      else rowRefs.current.delete(student.id);
                                    }}
                                    className={`transition-colors ${
                                      isHighlighted
                                        ? 'bg-teal-50/90'
                                        : 'hover:bg-slate-50/90'
                                    }`}
                                  >
                                    <td className="px-4 py-3 text-center text-xs font-bold text-teal-800 font-mono-num">
                                      {student.gradeOrderNumber}
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="font-semibold text-slate-900">
                                        {student.fullName}
                                      </div>
                                      {(student.notes || extraEntries.length > 0) && (
                                        <div className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                                          {student.notes}
                                          {student.notes && extraEntries.length > 0 ? ' · ' : ''}
                                          {extraEntries
                                            .slice(0, 2)
                                            .map(([k, v]) => `${k}: ${v}`)
                                            .join(' · ')}
                                        </div>
                                      )}
                                    </td>
                                    <td className="px-4 py-3 text-center text-slate-700 whitespace-nowrap">
                                      {resolvedGender || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-center text-slate-700 whitespace-nowrap">
                                      {resolvedReligion || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-slate-700 font-mono-num">
                                      {student.studentNumber || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-slate-700">
                                      {student.classroom || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-left">
                                      <div className="inline-flex items-center justify-end gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditModal(student)}
                                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700"
                                          aria-label={`تعديل ${student.fullName}`}
                                          title="تعديل"
                                        >
                                          <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setStudentToDelete(student)}
                                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
                                          aria-label={`حذف ${student.fullName}`}
                                          title="حذف"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile List View */}
                        <ul className="md:hidden divide-y divide-slate-100">
                          {group.students.map((student) => {
                            const isHighlighted = highlightedId === student.id;
                            const resolvedGender = resolveStudentGender(student);
                            const resolvedReligion = resolveStudentReligion(student);
                            return (
                              <li
                                key={student.id}
                                ref={(el) => {
                                  if (el) rowRefs.current.set(student.id, el);
                                  else rowRefs.current.delete(student.id);
                                }}
                                className={`flex items-start justify-between gap-3 px-4 py-3.5 transition-colors ${
                                  isHighlighted ? 'bg-teal-50/90' : ''
                                }`}
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <span className="mt-0.5 w-7 shrink-0 text-center text-xs font-bold text-teal-800 font-mono-num">
                                    {student.gradeOrderNumber}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 break-words">
                                      {student.fullName}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600">
                                      {resolvedGender && <span>{resolvedGender}</span>}
                                      {resolvedReligion && (
                                        <>
                                          {resolvedGender && <span aria-hidden="true">·</span>}
                                          <span>{resolvedReligion}</span>
                                        </>
                                      )}
                                      {student.classroom && (
                                        <>
                                          {(resolvedGender || resolvedReligion) && (
                                            <span aria-hidden="true">·</span>
                                          )}
                                          <span>{student.classroom}</span>
                                        </>
                                      )}
                                      {student.studentNumber && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono-num">
                                            رقم {student.studentNumber}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    {student.notes && (
                                      <p className="mt-1 text-xs text-slate-500">{student.notes}</p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditModal(student)}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-teal-800"
                                    aria-label={`تعديل ${student.fullName}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setStudentToDelete(student)}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"
                                    aria-label={`حذف ${student.fullName}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>

                        {/* Per-Grade Bottom Statistics Summary Table (mirrors school roster footer) */}
                        <div className="border-t border-slate-200 bg-slate-50/80 px-4 sm:px-5 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-bold text-slate-800">
                              إحصائيات كشف {group.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-5 divide-x divide-x-reverse divide-slate-200 rounded-lg border border-slate-200 bg-white text-center text-xs">
                            <div className="px-2 py-2">
                              <div className="text-slate-500">البنين</div>
                              <div className="mt-0.5 font-bold font-mono-num text-slate-900">
                                {group.statistics.boys}
                              </div>
                            </div>
                            <div className="px-2 py-2">
                              <div className="text-slate-500">البنات</div>
                              <div className="mt-0.5 font-bold font-mono-num text-slate-900">
                                {group.statistics.girls}
                              </div>
                            </div>
                            <div className="px-2 py-2">
                              <div className="text-slate-500">المسلمون</div>
                              <div className="mt-0.5 font-bold font-mono-num text-slate-900">
                                {group.statistics.muslims}
                              </div>
                            </div>
                            <div className="px-2 py-2">
                              <div className="text-slate-500">المسيحيون</div>
                              <div className="mt-0.5 font-bold font-mono-num text-slate-900">
                                {group.statistics.christians}
                              </div>
                            </div>
                            <div className="bg-teal-50/50 px-2 py-2">
                              <div className="text-teal-900 font-medium">الإجمالي</div>
                              <div className="mt-0.5 font-bold font-mono-num text-teal-800">
                                {group.statistics.total}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <OfflineIndicator />

      {/* Modals */}
      <StudentFormModal
        isOpen={isFormOpen}
        editingStudent={editingStudent}
        defaultGrade={defaultFormGrade}
        existingStudents={sortedStudents}
        existingClassrooms={classrooms}
        onClose={() => {
          setIsFormOpen(false);
          setEditingStudent(null);
        }}
        onSubmit={handleSaveStudent}
      />

      <ImportExcelModal
        isOpen={isImportOpen}
        existingStudents={sortedStudents}
        defaultGrade={
          selectedGrade !== 'all' && selectedGrade !== '__unspecified__'
            ? selectedGrade
            : ''
        }
        onClose={() => setIsImportOpen(false)}
        onImport={handleBulkImport}
      />

      <DeleteConfirmModal
        student={studentToDelete}
        onClose={() => setStudentToDelete(null)}
        onConfirm={handleDeleteStudent}
      />

      <PrintPreviewModal
        isOpen={isPrintOpen}
        options={printOptions}
        currentCount={displayedStudents.length}
        totalCount={sortedStudents.length}
        gradeCounts={gradeCounts.byGrade}
        stageCounts={stageCounts.byStage}
        activeScopeLabel={activeScopeLabel}
        stats={printableStats}
        onChangeOptions={setPrintOptions}
        onClose={() => setIsPrintOpen(false)}
        onPrint={handleTriggerPrint}
      />

      {/* A4 RTL Print / Save-as-PDF Surface */}
      <PrintableRoster
        gradeGroups={printableGradeGroups}
        allStudents={sortedStudents}
        options={printOptions}
        classroomLabel={selectedClassroom}
      />
    </div>
  );
}
