/**
 * Single-series column chart (server-rendered, no JS). One hue (brand-500, validated against the
 * light surface), columns ≤ 24px with a 4px rounded top on a hairline baseline, hover tooltips,
 * and a table view so no value depends on seeing the chart.
 */
export function ColumnChart({
  title,
  points,
  format = (n) => n.toLocaleString("en-IN"),
}: {
  title: string;
  points: { label: string; value: number }[];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const top = niceCeil(max);
  const last = points[points.length - 1];
  const maxIdx = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0);
  const total = points.reduce((s, p) => s + p.value, 0);

  return (
    <figure className="card !p-4">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-brand-900">{title}</span>
        <span className="text-xs text-stone-500">Total {format(total)}</span>
      </figcaption>
      <div className="mt-4 flex gap-2">
        <div className="flex h-36 flex-col justify-between pt-5 text-right text-[11px] leading-none text-stone-400 tabular-nums">
          <span className="-translate-y-1/2">{format(top)}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative flex-1">
          <div aria-hidden className="absolute inset-x-0 top-5 border-t border-stone-100" />
          {/* pt-5 leaves room for the value label above the tallest column */}
          <div className="flex h-36 items-end gap-0.5 border-b border-stone-200 pt-5" role="img" aria-label={`${title}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(", ")}`}>
            {points.map((p, i) => {
              const h = (p.value / top) * 100;
              const labelled = (i === points.length - 1 || i === maxIdx) && p.value > 0;
              return (
                <div key={p.label} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0}>
                  {labelled && (
                    <span className="absolute text-[11px] font-semibold whitespace-nowrap text-stone-700 tabular-nums" style={{ bottom: `calc(${h}% + 4px)` }}>
                      {format(p.value)}
                    </span>
                  )}
                  <div className="w-full max-w-6 rounded-t bg-[#a8325a] transition-opacity group-hover:opacity-80" style={{ height: `${h}%`, minHeight: p.value > 0 ? 2 : 0 }} />
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-stone-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow group-hover:block group-focus:block">
                    {p.label}: <strong>{format(p.value)}</strong>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-stone-400">
            <span>{points[0]?.label}</span>
            <span>{last?.label}</span>
          </div>
        </div>
      </div>
      <details className="mt-2 text-xs text-stone-500">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-2 w-full">
          <tbody>
            {points.map((p) => (
              <tr key={p.label} className="border-t border-stone-100">
                <td className="py-0.5">{p.label}</td>
                <td className="py-0.5 text-right tabular-nums">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function niceCeil(n: number) {
  if (n <= 5) return 5;
  const pow = 10 ** Math.floor(Math.log10(n));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= n) return m * pow;
  return 10 * pow;
}
