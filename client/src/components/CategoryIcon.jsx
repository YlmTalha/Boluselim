// CategoryIcon.jsx — a small coloured tile with a picture for each expense category
// (her harcama kategorisi için resimli, renkli küçük bir kutu)

// Simple line drawings, 24×24 (basit çizgi resimler, 24×24)
const ICONS = {
  // a lightning bolt: electricity, water, internet bills (şimşek: elektrik, su, internet faturaları)
  bills: 'M13 3 L5 13.5 H11.5 L10.5 21 L19 10 H12.5 Z',
  // a shopping cart (alışveriş arabası)
  groceries: 'M3 4 H5.5 L8 15 H18 L20 7.5 H6.5 M8.5 19.5 a1 1 0 1 0 2 0 a1 1 0 1 0 -2 0 M16 19.5 a1 1 0 1 0 2 0 a1 1 0 1 0 -2 0',
  // a fork and a knife (çatal ve bıçak)
  food: 'M7 3 V21 M4.5 3 V8.5 Q7 11 9.5 8.5 V3 M16.5 21 V3 Q19.5 6 19.5 12 H16.5',
  // a bus (otobüs)
  transport: 'M5 4 H19 V17 H5 Z M5 11 H19 M8 17 V20 M16 17 V20 M8.5 14 h0.01 M15.5 14 h0.01',
  // a bed (yatak)
  accommodation: 'M3 6 V19 M3 15 H21 V19 M3 11 H9 V15 M9 11 H18 Q21 11 21 14 V15',
  // a ticket with a cut line (kesik çizgili bilet)
  tickets: 'M3 7 H21 V10 Q19 12 21 14 V17 H3 V14 Q5 12 3 10 Z M14 7 V9 M14 11 V13 M14 15 V17',
  // three dots (üç nokta)
  other: 'M6 12 h0.01 M12 12 h0.01 M18 12 h0.01',
};

export default function CategoryIcon({ category, size = 36 }) {
  const known = ICONS[category] ? category : 'other';
  return (
    <span className={`category-icon ${known}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55}>
        <path
          d={ICONS[known]}
          fill="none"
          stroke="currentColor"
          strokeWidth={known === 'other' ? 3.5 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
