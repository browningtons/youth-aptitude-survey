export interface BarListRow {
  key: string;
  label: string;
  value: number;
  /** What to print at the end of the row, such as "12 (40%)". */
  text: string;
  color: string;
}

/** Horizontal bars from zero, each with its name and number beside it, so no axis or key is needed. */
export default function BarList({ rows, max }: { rows: BarListRow[]; max?: number }) {
  const scale = Math.max(max ?? 0, ...rows.map(row => row.value)) || 1;
  return (
    <ul className="space-y-3 text-left">
      {rows.map(row => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="font-bold text-sm">{row.label}</span>
            <span className="text-sm font-semibold opacity-80 tabular-nums">{row.text}</span>
          </div>
          <div className="w-full h-3 rounded-r-full bg-current/10 overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-r-full" style={{ width: `${(row.value / scale) * 100}%`, backgroundColor: row.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
