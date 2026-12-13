// CategoryChart.jsx — how much of the month went to each category, as horizontal bars
// (ayın harcamasının kategorilere dağılımı — yatay çubuklarla)
import { CATEGORY_LABELS } from '../categories.js';
import { formatTL } from '../money.js';

// Plain HTML bars: each bar's width is its share of the biggest category, so no chart library is needed
// (Düz HTML çubuklar: her çubuğun genişliği en büyük kategoriye oranıdır; grafik kütüphanesi gerekmez)
export default function CategoryChart({ expenses }) {
  // Add up the amounts per category (kategori başına tutarları topla)
  const totals = new Map();
  for (const e of expenses) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amountCents);
  const rows = [...totals.entries()].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents);
  if (rows.length === 0) return null;

  const total = rows.reduce((sum, r) => sum + r.cents, 0);
  const biggest = rows[0].cents;

  return (
    <figure className="category-chart">
      <figcaption className="muted small-label">Kategoriye göre</figcaption>
      <ul>
        {rows.map((r) => {
          const percent = Math.round((r.cents / total) * 100);
          return (
            // title shows the details on hover (title üzerine gelince ayrıntıyı gösterir)
            <li key={r.category} title={`${CATEGORY_LABELS[r.category]}: ${formatTL(r.cents)} (%${percent})`}>
              <span className="chart-label">{CATEGORY_LABELS[r.category]}</span>
              <span className="chart-track">
                <span className="chart-bar" style={{ width: `${(r.cents / biggest) * 100}%` }} />
              </span>
              <span className="chart-value">
                {formatTL(r.cents)} <span className="muted">%{percent}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
