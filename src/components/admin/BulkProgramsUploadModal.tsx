import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Plus,
  Crown,
  Users,
  X,
  RefreshCw,
  ListPlus,
  Sparkles,
  Check,
} from 'lucide-react';
import { Wing, WingProgram } from '../../types';
import {
  ParsedProgramRow,
  QUICK_TARGET_CLASSES,
  VALID_STATUSES,
  buildWingProgramPayload,
  deriveMonthAndAcademicYear,
  downloadProgramExcelTemplate,
  getCanonicalWingOptions,
  parseProgramExcelFile,
  validateParsedRow,
} from '../../utils/programExcelHelper';

export interface BulkProgramsUploadPanelProps {
  wings: Wing[];
  defaultWingId?: string;
  initialMode?: 'excel' | 'quick';
  onBulkSave: (
    programs: Array<Omit<WingProgram, 'id'>>
  ) => Promise<{ success: boolean; savedCount: number; message?: string }>;
  onSuccessClose: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const createEmptyRow = (
  wings: Wing[],
  defaultWingId?: string,
  overrides?: Partial<ParsedProgramRow>
): ParsedProgramRow => {
  const options = getCanonicalWingOptions(wings);
  const chosen =
    options.find((o) => o.id === defaultWingId) ||
    options.find((o) => o.id === 'core-committee') ||
    options[0];
  const today = new Date().toISOString().split('T')[0];
  const { month, academicYear } = deriveMonthAndAcademicYear(today);

  const base: Omit<ParsedProgramRow, 'errors'> = {
    rowKey: `qrow_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    rawWingName: chosen?.name || 'Core Committee',
    wingId: chosen?.id || 'core-committee',
    wingName: chosen?.name || 'Core Committee',
    wingMatched: Boolean(chosen),
    title: '',
    date: today,
    targetClass: 'All Campus Students & Scholars',
    academicYear,
    month,
    venue: '',
    status: 'Completed',
    description: '',
    ...overrides,
  };
  return {
    ...base,
    errors: validateParsedRow(base),
  };
};

export const BulkProgramsUploadPanel: React.FC<BulkProgramsUploadPanelProps> = ({
  wings,
  defaultWingId = 'core-committee',
  initialMode = 'excel',
  onBulkSave,
  onSuccessClose,
  showToast,
}) => {
  const wingOptions = useMemo(() => getCanonicalWingOptions(wings), [wings]);
  const [mode, setMode] = useState<'excel' | 'quick'>(initialMode);
  const [rows, setRows] = useState<ParsedProgramRow[]>(() =>
    initialMode === 'quick' ? [createEmptyRow(wings, defaultWingId)] : []
  );
  const [selectedDefaultWingId, setSelectedDefaultWingId] = useState<string>(defaultWingId);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheetInfo, setSheetInfo] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'core' | 'wings' | 'errors'>('all');
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === 'quick' && rows.length === 0) {
      setRows([createEmptyRow(wings, defaultWingId)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const handleDownloadTemplate = () => {
    try {
      const name = downloadProgramExcelTemplate(wings);
      showToast(`Excel template "${name}" downloaded!`);
    } catch (err: any) {
      showToast(err?.message || 'Could not generate Excel template.', 'error');
    }
  };

  const handleProcessFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setParseError('Please upload a valid Excel file (.xlsx, .xls, or .csv).');
      return;
    }

    setParseError(null);
    setIsParsing(true);
    try {
      const result = await parseProgramExcelFile(file, wings, selectedDefaultWingId);
      if (result.rows.length === 0) {
        setParseError('No program rows found in the uploaded file. Please fill Sheet 1 ("Programs Upload") and try again.');
        setRows([]);
        setFileName(null);
        setSheetInfo(null);
        return;
      }
      setRows(result.rows);
      setFileName(file.name);
      setSheetInfo(
        `Sheet: "${result.sheetName}" • ${result.rows.length} rows loaded${
          result.truncated ? ` (capped from ${result.totalRead})` : ''
        }`
      );
      setFilterMode('all');
      showToast(`${result.rows.length} programs loaded for Preview! Please review & edit before submitting.`);
    } catch (err: any) {
      setParseError(err?.message || 'Failed to read Excel file. Make sure it follows the template format.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleUpdateRow = (rowKey: string, patch: Partial<ParsedProgramRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowKey !== rowKey) return r;
        const next: Omit<ParsedProgramRow, 'errors'> = { ...r, ...patch };
        if (patch.date) {
          const derived = deriveMonthAndAcademicYear(patch.date);
          next.month = derived.month;
          next.academicYear = derived.academicYear;
        }
        if (patch.wingId !== undefined) {
          const matchedOpt = wingOptions.find((o) => o.id === patch.wingId);
          next.wingName = matchedOpt ? matchedOpt.name : '';
          next.wingMatched = Boolean(matchedOpt);
          next.rawWingName = matchedOpt ? matchedOpt.name : r.rawWingName;
        }
        return { ...next, errors: validateParsedRow(next) };
      })
    );
  };

  const handleDeleteRow = (rowKey: string) => {
    setRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(wings, selectedDefaultWingId)]);
  };

  const handleApplyDefaultWingToAll = () => {
    const matchedOpt = wingOptions.find((o) => o.id === selectedDefaultWingId);
    if (!matchedOpt) return;
    setRows((prev) =>
      prev.map((r) => {
        const next: Omit<ParsedProgramRow, 'errors'> = {
          ...r,
          wingId: matchedOpt.id,
          wingName: matchedOpt.name,
          rawWingName: matchedOpt.name,
          wingMatched: true,
        };
        return { ...next, errors: validateParsedRow(next) };
      })
    );
    showToast(`Applied "${matchedOpt.name}" to all rows.`);
  };

  const stats = useMemo(() => {
    const total = rows.length;
    const valid = rows.filter((r) => r.errors.length === 0).length;
    const invalid = total - valid;
    const core = rows.filter((r) => r.wingId === 'core-committee').length;
    const wingsCount = rows.filter((r) => r.wingId && r.wingId !== 'core-committee').length;
    return { total, valid, invalid, core, wingsCount };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (filterMode === 'core') return rows.filter((r) => r.wingId === 'core-committee');
    if (filterMode === 'wings') return rows.filter((r) => r.wingId !== 'core-committee');
    if (filterMode === 'errors') return rows.filter((r) => r.errors.length > 0);
    return rows;
  }, [rows, filterMode]);

  const handleSubmitAll = async () => {
    const validRows = rows.filter((r) => r.errors.length === 0);
    if (validRows.length === 0) {
      showToast('No valid rows to save. Please fill Wing, Program Name, Date, and Category.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payloads = validRows.map(buildWingProgramPayload);
      const res = await onBulkSave(payloads);
      if (!res.success) {
        showToast(res.message || 'Failed to save programs to Supabase.', 'error');
        return;
      }

      const coreSaved = payloads.filter((p) => p.wingId === 'core-committee').length;
      const wingSaved = payloads.length - coreSaved;
      showToast(
        `${res.savedCount} programs saved to Supabase! (${coreSaved} Core Committee, ${wingSaved} Wings)`
      );
      setRows([]);
      setFileName(null);
      setSheetInfo(null);
      onSuccessClose();
    } catch (err: any) {
      showToast(err?.message || 'Bulk save failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher: Excel Upload vs Quick Multi-Row Entry */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-950 p-1.5 rounded-xl border border-stone-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('excel')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'excel'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xlsx) Bulk Upload</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('quick');
              if (rows.length === 0) {
                setRows([createEmptyRow(wings, selectedDefaultWingId)]);
              }
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'quick'
                ? 'bg-amber-400 text-stone-950 shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <ListPlus className="w-3.5 h-3.5" />
            <span>Quick Entry (Name, Date & Category)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Excel Format (.xlsx)</span>
        </button>
      </div>

      {/* Excel Mode Upload Zone */}
      {mode === 'excel' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Step 1: Template Format Card */}
          <div className="md:col-span-5 p-4 rounded-xl bg-stone-950/90 border border-stone-800 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-emerald-400 uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Step 1 • Excel Format Download</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                Template download karein — isme <strong className="text-white">Core Committee</strong> aur sabhi{' '}
                <strong className="text-white">{wingOptions.length - 1} Wings</strong> ke exact names sheet 2 mein diye gaye hain.
              </p>
              <div className="flex flex-wrap gap-1 pt-1">
                {['Wing / Core Committee', 'Program Name', 'Date', 'Category'].map((col) => (
                  <span
                    key={`col-chip-${col}`}
                    className="px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-[10px] font-mono text-amber-300"
                  >
                    {col}*
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Template (.xlsx)</span>
              </button>
              <a
                href="/templates/Anjuman_Programs_Upload_Template.xlsx"
                download="Anjuman_Programs_Upload_Template.xlsx"
                className="px-2.5 py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-xl text-[11px] font-semibold transition-colors"
                title="Direct static template link"
              >
                Direct File
              </a>
            </div>
          </div>

          {/* Step 2: Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.[0]) {
                handleProcessFile(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => !isParsing && fileInputRef.current?.click()}
            className={`md:col-span-7 p-5 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[140px] ${
              isDragging
                ? 'border-amber-400 bg-amber-950/20'
                : 'border-stone-700 bg-stone-950/60 hover:border-emerald-500/60 hover:bg-stone-900/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleProcessFile(e.target.files[0]);
                  e.target.value = '';
                }
              }}
            />

            {isParsing ? (
              <div className="flex flex-col items-center gap-2 text-emerald-300">
                <RefreshCw className="w-7 h-7 animate-spin" />
                <span className="text-xs font-semibold">Reading Excel sheet...</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="w-10 h-10 mx-auto rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-amber-400">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-white">
                  Step 2 • {fileName ? `Loaded: ${fileName}` : 'Click or Drag & Drop Excel File Here'}
                </p>
                <p className="text-[11px] text-stone-400 font-mono">
                  {sheetInfo || 'Supports .xlsx, .xls, .csv • Submit se pehle Preview & Edit milega'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {parseError && (
        <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Default Wing selector + Bulk Apply (helpful for Quick Entry & unmatched Excel rows) */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-stone-950 border border-stone-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-stone-400">Default Wing:</span>
          <select
            value={selectedDefaultWingId}
            onChange={(e) => setSelectedDefaultWingId(e.target.value)}
            className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            {wingOptions.map((o) => (
              <option key={`def-wing-${o.id}`} value={o.id}>
                {o.id === 'core-committee' ? '★ Core Committee (Apex)' : o.name}
              </option>
            ))}
          </select>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={handleApplyDefaultWingToAll}
              className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-[11px] font-semibold border border-stone-700 cursor-pointer"
            >
              Apply to All Rows
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Row</span>
        </button>
      </div>

      {/* Interactive Preview & Inline Edit Table */}
      {rows.length > 0 && (
        <div className="space-y-2.5">
          {/* Stats & Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-stone-100 text-stone-950 font-bold border-stone-100'
                    : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-stone-600'
                }`}
              >
                All ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('core')}
                className={`px-2.5 py-1 rounded-lg border cursor-pointer flex items-center gap-1 ${
                  filterMode === 'core'
                    ? 'bg-amber-400 text-stone-950 font-bold border-amber-300'
                    : 'bg-amber-950/30 text-amber-300 border-amber-500/30 hover:border-amber-400'
                }`}
              >
                <Crown className="w-3 h-3" />
                <span>Core ({stats.core})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('wings')}
                className={`px-2.5 py-1 rounded-lg border cursor-pointer flex items-center gap-1 ${
                  filterMode === 'wings'
                    ? 'bg-emerald-500 text-stone-950 font-bold border-emerald-400'
                    : 'bg-emerald-950/30 text-emerald-300 border-emerald-500/30 hover:border-emerald-400'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Wings ({stats.wingsCount})</span>
              </button>
              {stats.invalid > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode('errors')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer flex items-center gap-1 ${
                    filterMode === 'errors'
                      ? 'bg-red-500 text-white font-bold border-red-400'
                      : 'bg-red-950/40 text-red-300 border-red-500/40'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Needs Fix ({stats.invalid})</span>
                </button>
              )}
            </div>

            <span className="text-[11px] text-emerald-400 font-mono">
              Preview — Edit any row directly before Submit
            </span>
          </div>

          <datalist id="anjuman-target-class-options">
            {QUICK_TARGET_CLASSES.map((c) => (
              <option key={`cls-dl-${c}`} value={c} />
            ))}
          </datalist>

          <div className="border border-stone-800 rounded-xl overflow-x-auto bg-stone-950 max-h-[340px] overflow-y-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead className="sticky top-0 z-10 bg-stone-900 border-b border-stone-800 text-[10px] font-mono uppercase text-stone-400">
                <tr>
                  <th className="py-2.5 px-2.5 w-8">#</th>
                  <th className="py-2.5 px-2.5 w-48">Wing / Core Committee *</th>
                  <th className="py-2.5 px-2.5">Program Name *</th>
                  <th className="py-2.5 px-2.5 w-36">Date *</th>
                  <th className="py-2.5 px-2.5 w-48">Category / Class *</th>
                  <th className="py-2.5 px-2.5 w-28">Status</th>
                  <th className="py-2.5 px-2 w-10 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/80 text-xs">
                {filteredRows.map((row, idx) => {
                  const hasError = row.errors.length > 0;
                  const isCore = row.wingId === 'core-committee';
                  return (
                    <tr
                      key={row.rowKey}
                      className={
                        hasError
                          ? 'bg-red-950/20'
                          : isCore
                          ? 'bg-amber-950/10 hover:bg-amber-950/20'
                          : 'hover:bg-stone-900/60'
                      }
                    >
                      <td className="py-2 px-2.5 font-mono text-[11px] text-stone-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={row.wingId}
                          onChange={(e) => handleUpdateRow(row.rowKey, { wingId: e.target.value })}
                          className={`w-full rounded-lg px-2 py-1.5 text-xs bg-stone-900 border focus:outline-none ${
                            !row.wingMatched
                              ? 'border-red-500 text-red-200'
                              : isCore
                              ? 'border-amber-500/50 text-amber-300 font-semibold'
                              : 'border-emerald-600/40 text-emerald-200'
                          }`}
                        >
                          {!row.wingMatched && (
                            <option value="">
                              {row.rawWingName ? `Unmatched: ${row.rawWingName}` : '-- Select Wing --'}
                            </option>
                          )}
                          {wingOptions.map((o) => (
                            <option key={`row-opt-${row.rowKey}-${o.id}`} value={o.id}>
                              {o.id === 'core-committee' ? '★ Core Committee' : o.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.title}
                          placeholder="Program Name..."
                          onChange={(e) => handleUpdateRow(row.rowKey, { title: e.target.value })}
                          className={`w-full rounded-lg px-2 py-1.5 text-xs bg-stone-900 text-white border focus:outline-none focus:border-emerald-500 ${
                            !row.title.trim() ? 'border-red-500' : 'border-stone-700'
                          }`}
                        />
                        {hasError && (
                          <span className="block text-[10px] text-red-400 font-mono mt-0.5">
                            {row.errors.join(' • ')}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => handleUpdateRow(row.rowKey, { date: e.target.value })}
                          className={`w-full rounded-lg px-2 py-1.5 text-xs font-mono bg-stone-900 text-white border focus:outline-none focus:border-emerald-500 ${
                            !row.date ? 'border-red-500' : 'border-stone-700'
                          }`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          list="anjuman-target-class-options"
                          value={row.targetClass}
                          placeholder="e.g. Aliya 1st Year"
                          onChange={(e) =>
                            handleUpdateRow(row.rowKey, { targetClass: e.target.value })
                          }
                          className={`w-full rounded-lg px-2 py-1.5 text-xs bg-stone-900 text-white border focus:outline-none focus:border-emerald-500 ${
                            !row.targetClass.trim() ? 'border-red-500' : 'border-stone-700'
                          }`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            handleUpdateRow(row.rowKey, {
                              status: e.target.value as 'Completed' | 'Upcoming' | 'Ongoing',
                            })
                          }
                          className="w-full rounded-lg px-2 py-1.5 text-xs bg-stone-900 text-stone-200 border border-stone-700 focus:outline-none"
                        >
                          {VALID_STATUSES.map((s) => (
                            <option key={`st-${s}`} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.rowKey)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-red-400 hover:bg-red-950/40 cursor-pointer transition-colors"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer Submit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-800">
        <div className="text-[11px] font-mono text-stone-400">
          {rows.length === 0 ? (
            <span>Upload an Excel file or switch to Quick Entry to add programs.</span>
          ) : stats.valid > 0 ? (
            <span className="text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Ready to save {stats.valid} program{stats.valid === 1 ? '' : 's'} ({stats.core} Core Committee,{' '}
                {stats.wingsCount} Wings)
                {stats.invalid > 0 ? ` • ${stats.invalid} invalid row(s) will be skipped` : ''}
              </span>
            </span>
          ) : (
            <span className="text-red-400">Fix highlighted rows to enable submit.</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSuccessClose}
            className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving || stats.valid === 0}
            onClick={handleSubmitAll}
            className="px-5 py-2 bg-amber-400 hover:bg-amber-300 disabled:bg-stone-700 disabled:text-stone-400 text-stone-950 rounded-xl text-xs font-black cursor-pointer shadow transition-colors flex items-center gap-1.5"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Saving to Supabase...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Submit {stats.valid > 0 ? `(${stats.valid})` : ''} to Supabase</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

interface BulkProgramsUploadModalProps extends BulkProgramsUploadPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BulkProgramsUploadModal: React.FC<BulkProgramsUploadModalProps> = ({
  isOpen,
  onClose,
  ...panelProps
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-700 rounded-2xl p-5 sm:p-6 w-full max-w-5xl shadow-2xl text-stone-100 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                <span>Excel Bulk Upload & Quick Program Entry</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold uppercase">
                  Core Committee + Wings
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Download template, upload Excel, preview & edit rows, then submit directly to Core Committee & Wings in Supabase.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <BulkProgramsUploadPanel
          {...panelProps}
          onSuccessClose={onClose}
        />
      </div>
    </div>
  );
};
