/** Satu term kepengurusan = 2 raport. Satu "periode" di aplikasi = satu raport. */
export type RaportNo = 1 | 2;

/** Term dimulai Oktober. Agu–Sep (jeda) sudah diarahkan ke term berikutnya. */
export function currentTermRaport(now = new Date()): { startYear: number; no: RaportNo } {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  if (m >= 8) return { startYear: y, no: 1 };
  if (m <= 2) return { startYear: y - 1, no: 1 };
  return { startYear: y - 1, no: 2 };
}

export function coverageLabel(startYear: number, no: RaportNo): string {
  return no === 1 ? `Okt ${startYear} – Feb ${startYear + 1}` : `Mar – Jul ${startYear + 1}`;
}

export function periodNameFor(startYear: number, no: RaportNo): string {
  return `Term ${startYear}/${startYear + 1} · Raport ${no} (${coverageLabel(startYear, no)})`;
}

export function parsePeriodName(name: string): { startYear: number; no: RaportNo } | null {
  const m = /Term (20\d{2})\/20\d{2}\s*·\s*Raport ([12])/i.exec(name ?? '');
  return m ? { startYear: Number(m[1]), no: Number(m[2]) as RaportNo } : null;
}
