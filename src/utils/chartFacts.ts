import type { AnalyticsData, Aptitude } from '../types';

/** A heading worded in the translation files, and the values to drop into it. */
export interface Fact {
  key: string;
  vars: Record<string, string | number>;
}

export const fill = (text: string, vars: Record<string, string | number>): string =>
  Object.entries(vars).reduce((out, [name, value]) => out.split(`{${name}}`).join(String(value)), text);

export const APTITUDES: Aptitude[] = ['Builder', 'Thinker', 'Creator', 'Helper', 'Persuader', 'Organizer'];

interface Row {
  label: string;
  value: number;
}

/** Every row that shares the highest value. Empty when everything is zero. */
export function leaders<T extends { value: number }>(rows: T[]): T[] {
  const top = Math.max(0, ...rows.map(row => row.value));
  return top > 0 ? rows.filter(row => row.value === top) : [];
}

/** Picks `base` for one leader, `baseTie` for two, `baseEven` for more, `baseNone` for no data. */
export function leaderFact(base: string, rows: Row[]): Fact {
  const top = leaders(rows);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (top.length === 0) return { key: `${base}None`, vars: {} };
  const vars = { a: top[0].label, b: top[1]?.label ?? '', n: top[0].value, total };
  if (top.length === 1) return { key: base, vars };
  return { key: top.length === 2 ? `${base}Tie` : `${base}Even`, vars: { ...vars, count: top.length } };
}

export type GradeRow = AnalyticsData['byAgeGroupAptitude'][number];

/** Whether one aptitude is on top in every grade level that has answers. */
export function gradeFact(rows: GradeRow[], label: (aptitude: Aptitude) => string): Fact {
  const tops = rows
    .map(row => leaders(APTITUDES.map(aptitude => ({ aptitude, value: Number(row[aptitude]) || 0 }))).map(t => t.aptitude))
    .filter(top => top.length > 0);
  if (tops.length < 2) return { key: 'dashboard.gradeOne', vars: {} };
  const shared = tops[0].filter(aptitude => tops.every(top => top.length === 1 && top[0] === aptitude));
  return shared.length === 1
    ? { key: 'dashboard.gradeSame', vars: { a: label(shared[0]) } }
    : { key: 'dashboard.gradeDiffers', vars: {} };
}

const DAY_MS = 86_400_000;

/** One row per calendar day, so a day with no surveys shows as a gap and not as a missing column. */
export function everyDay(byDate: AnalyticsData['byDate']): AnalyticsData['byDate'] {
  const counts = new Map<string, number>();
  for (const { date, count } of byDate) counts.set(date, (counts.get(date) ?? 0) + count);
  const dates = [...counts.keys()].sort();
  const start = Date.parse(`${dates[0]}T00:00:00Z`);
  const end = Date.parse(`${dates[dates.length - 1]}T00:00:00Z`);
  const days = (end - start) / DAY_MS + 1;
  // An unreadable date, or years of days, is better shown as it came.
  if (!Number.isInteger(days) || days > 400) return dates.map(date => ({ date, count: counts.get(date)! }));
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(start + i * DAY_MS).toISOString().slice(0, 10);
    return { date, count: counts.get(date) ?? 0 };
  });
}

export function formatDay(date: string, lang: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(lang, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
