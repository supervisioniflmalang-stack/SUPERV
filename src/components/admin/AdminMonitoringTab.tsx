import { CheckCircle2, Clock, Copy, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminDashboardData } from '../../lib/types';
import { buildReminderMessage, formatPercent } from '../../lib/utils';

interface AdminMonitoringTabProps {
  data: AdminDashboardData;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type FilterMode = 'all' | 'pending' | 'done';

export function AdminMonitoringTab({ data, onNotify }: AdminMonitoringTabProps) {
  const { period, members, assignments, responses } = data;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const submittedIds = useMemo(() => new Set(responses.map((r) => r.assignmentId)), [responses]);

  const evaluatorRows = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        department: string;
        division: string;
        active: boolean;
        total: number;
        done: number;
        pendingNames: string[];
      }
    >();

    for (const m of members) {
      map.set(m.id, {
        id: m.id,
        name: m.name,
        department: m.department,
        division: m.division,
        active: m.active,
        total: 0,
        done: 0,
        pendingNames: [],
      });
    }

    for (const asg of assignments) {
      const entry = map.get(asg.evaluatorId);
      if (!entry) continue;
      entry.total += 1;
      if (submittedIds.has(asg.id)) {
        entry.done += 1;
      } else {
        entry.pendingNames.push(asg.evaluateeName);
      }
    }

    return Array.from(map.values())
      .filter((e) => e.total > 0)
      .sort((a, b) => {
        const aRem = a.total - a.done;
        const bRem = b.total - b.done;
        if (bRem !== aRem) return bRem - aRem;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [members, assignments, submittedIds]);

  const unfinishedRows = useMemo(
    () => evaluatorRows.filter((r) => r.done < r.total),
    [evaluatorRows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluatorRows.filter((row) => {
      const isComplete = row.done >= row.total;
      if (filter === 'pending' && isComplete) return false;
      if (filter === 'done' && !isComplete) return false;
      if (q) {
        return (
          row.name.toLowerCase().includes(q) ||
          row.department.toLowerCase().includes(q) ||
          row.division.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [evaluatorRows, filter, search]);

  const copyText = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', successMessage);
    } catch {
      onNotify('error', 'Gagal menyalin teks. Coba ulangi atau salin manual.');
    }
  };

  const handleCopyAllUnfinished = () => {
    if (unfinishedRows.length === 0) {
      onNotify('success', 'Semua penilai sudah selesai mengisi.');
      return;
    }
    const lines = unfinishedRows.map(
      (r, i) => `${i + 1}. ${r.name} (${r.department || '-'}) — ${r.done}/${r.total} selesai`
    );
    const header = `Daftar Penilai Belum Selesai · Peer Assessment IFL (${period.name})\nTotal belum selesai: ${unfinishedRows.length} orang\n\n`;
    copyText(header + lines.join('\n'), `Daftar ${unfinishedRows.length} penilai belum selesai berhasil disalin.`);
  };

  const tabs: Array<{ key: FilterMode; label: string }> = [
    { key: 'all', label: `Semua (${evaluatorRows.length})` },
    { key: 'pending', label: `Belum (${unfinishedRows.length})` },
    { key: 'done', label: `Selesai (${evaluatorRows.length - unfinishedRows.length})` },
  ];
  const filterIdx = Math.max(0, tabs.findIndex((t) => t.key === filter));

  return (
    <div className="space-y-5">
      {/* Page Intro */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-[28px] font-bold text-[#0F2544] tracking-tight">Progres Penilaian</h2>
          <p className="mt-1 text-[16px] text-[#4A5D75]">
            Pantau siapa saja yang sudah dan belum menyelesaikan penilaian.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyAllUnfinished}
          className="ios-btn ios-btn-navy w-full lg:w-auto shrink-0"
        >
          <Copy className="w-5 h-5" />
          <span>Salin Belum Selesai</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative sm:flex-1 sm:max-w-xs">
          <Search className="w-5 h-5 text-[#52637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau departemen..."
            className="ios-input pl-11"
          />
        </div>

        <div className="relative grid grid-cols-3 p-1 rounded-full bg-white/35 border border-white/50" role="tablist">
          <span
            aria-hidden="true"
            className="glass-capsule absolute top-1 bottom-1 left-1 rounded-full pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: 'calc((100% - 8px) / 3)',
              transform: `translate3d(${filterIdx * 100}%, 0, 0)`,
            }}
          />
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={`relative z-10 min-h-[40px] px-3 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer tabular-nums press-scale ${
                filter === tab.key ? 'text-[#0F2544]' : 'text-[#4A5D75]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {evaluatorRows.length === 0 ? (
        <div className="ios-card p-8 text-center text-[16px] text-[#52637A]">
          Belum ada pembagian penilaian untuk dipantau.
        </div>
      ) : filtered.length === 0 ? (
        <div className="ios-card p-8 text-center text-[16px] text-[#52637A]">
          Tidak ada penilai yang cocok dengan pencarianmu.
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((row, idx) => {
              const isDone = row.done >= row.total;
              const remaining = row.total - row.done;
              const ratio = row.total > 0 ? row.done / row.total : 0;
              return (
                <div
                  key={row.id}
                  className="ios-card p-4 space-y-3 animate-card-enter"
                  style={{ ['--stagger' as string]: Math.min(idx, 8) }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[16px] font-bold text-[#0F2544] truncate">{row.name}</p>
                      <p className="text-[13px] text-[#52637A] truncate">
                        {row.department || '—'}
                        {row.division ? ` · ${row.division}` : ''}
                      </p>
                    </div>
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0B6B63] shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Selesai</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#9A3412] shrink-0 tabular-nums">
                        <Clock className="w-4 h-4" />
                        <span>Kurang {remaining}</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[14px] tabular-nums">
                      <span className="text-[#52637A]">
                        {row.done} dari {row.total} selesai
                      </span>
                      <span className="font-mono font-bold text-[#0F2544]">
                        {formatPercent(row.done, row.total)}
                      </span>
                    </div>
                    <div className="h-2 bg-[#E8EEF6] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full progress-fill ${isDone ? 'bg-[#0D9488]' : 'bg-[#0F2544]'}`}
                        style={{ transform: `scaleX(${Math.max(0, Math.min(1, ratio))})` }}
                      />
                    </div>
                  </div>

                  {!isDone && (
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          buildReminderMessage(
                            row.name,
                            remaining,
                            row.total,
                            period.deadline,
                            period.name
                          ),
                          `Pesan pengingat untuk ${row.name} berhasil disalin.`
                        )
                      }
                      className="ios-btn ios-btn-secondary w-full text-[15px]"
                    >
                      <Copy className="w-4 h-4" />
                      <span>Salin Pesan Pengingat</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block ios-card-form overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#0F2544]/10 bg-white/40 text-[13px] font-semibold text-[#334E68]">
                    <th className="py-3.5 px-5">Penilai</th>
                    <th className="py-3.5 px-4">Departemen</th>
                    <th className="py-3.5 px-4 text-right">Progres</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Pengingat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F2544]/10 text-[15px]">
                  {filtered.map((row) => {
                    const isDone = row.done >= row.total;
                    const remaining = row.total - row.done;
                    return (
                      <tr key={row.id} className="hover:bg-white/40">
                        <td className="py-3.5 px-5 font-semibold text-[#0F2544]">{row.name}</td>
                        <td className="py-3.5 px-4 text-[#4A5D75] text-[14px]">
                          {row.department || '—'}
                          {row.division ? ` · ${row.division}` : ''}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[14px] font-semibold text-[#0F2544] tabular-nums whitespace-nowrap">
                          {row.done} / {row.total} ({formatPercent(row.done, row.total)})
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isDone ? (
                            <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0B6B63]">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Selesai</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#9A3412]">
                              <Clock className="w-4 h-4" />
                              <span className="tabular-nums">Kurang {remaining}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {!isDone ? (
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  buildReminderMessage(
                                    row.name,
                                    remaining,
                                    row.total,
                                    period.deadline,
                                    period.name
                                  ),
                                  `Pesan pengingat untuk ${row.name} berhasil disalin.`
                                )
                              }
                              className="ios-btn ios-btn-secondary min-h-[40px] px-4 text-[14px]"
                            >
                              <Copy className="w-4 h-4" />
                              <span>Salin Teks</span>
                            </button>
                          ) : (
                            <span className="text-[14px] text-[#6B7C93]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
