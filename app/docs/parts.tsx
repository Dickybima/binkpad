export type Section = { group: string; id: string; title: string; body: React.ReactNode };

export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return <div className="my-5 overflow-x-auto rounded-md border border-line"><table className="w-full min-w-[30rem] text-left text-sm"><thead className="bg-panel"><tr>{head.map((h) => <th key={h} className="eyebrow px-4 py-3 font-normal">{h}</th>)}</tr></thead><tbody className="divide-y divide-line border-t border-line">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-4 py-3 text-fg/85">{c}</td>)}</tr>)}</tbody></table></div>;
}
