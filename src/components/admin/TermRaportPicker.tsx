import { currentTermRaport, parsePeriodName, periodNameFor, type RaportNo } from '../../lib/termRaport';

/** Pilih term & raport; hasilnya mengisi nama periode (tetap bisa diketik manual). */
export function TermRaportPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const current = currentTermRaport();
  const selected = parsePeriodName(value);
  const years = Array.from(
    new Set([current.startYear - 1, current.startYear, current.startYear + 1, selected?.startYear ?? current.startYear])
  ).sort();

  return (
    <select
      aria-label="Pilih term dan raport"
      value={selected ? `${selected.startYear}-${selected.no}` : ''}
      onChange={(e) => {
        const [year, no] = e.target.value.split('-').map(Number);
        if (year) onChange(periodNameFor(year, no as RaportNo));
      }}
      className="w-full min-h-[42px] mb-2 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm"
    >
      <option value="">Pilih term &amp; raport…</option>
      {years.flatMap((y) =>
        ([1, 2] as const).map((no) => (
          <option key={`${y}-${no}`} value={`${y}-${no}`}>
            {periodNameFor(y, no)}
          </option>
        ))
      )}
    </select>
  );
}
