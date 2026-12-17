// GroupIcon.jsx — a small coloured tile with a picture for each group type
// (her grup türü için resimli, renkli küçük bir kutu)

// Simple line drawings, 24×24 (basit çizgi resimler, 24×24)
const ICONS = {
  // a house (ev)
  house: 'M4 11 L12 4 L20 11 M6 9.5 V20 H18 V9.5 M10 20 V14 H14 V20',
  // a suitcase (bavul)
  trip: 'M4 8 H20 V19 H4 Z M9 8 V5 H15 V8 M4 13 H20',
  // a calendar with a star (yıldızlı takvim)
  event: 'M4 6 H20 V20 H4 Z M4 10 H20 M8 4 V7 M16 4 V7 M12 12.5 L13.1 14.8 L15.5 15.1 L13.7 16.7 L14.2 19 L12 17.8 L9.8 19 L10.3 16.7 L8.5 15.1 L10.9 14.8 Z',
  // three dots (üç nokta)
  other: 'M6 12 h0.01 M12 12 h0.01 M18 12 h0.01',
};

export default function GroupIcon({ type, size = 40 }) {
  return (
    <span className={`group-icon ${type}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55}>
        <path
          d={ICONS[type] ?? ICONS.other}
          fill="none"
          stroke="currentColor"
          strokeWidth={type === 'other' ? 3.5 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
