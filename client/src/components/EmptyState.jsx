// EmptyState.jsx — a small drawing, a title and a hint for an empty list, so the page says what to do next
// (boş liste için küçük bir çizim, başlık ve ipucu; sayfa bir sonraki adımı söyler)

// Simple line drawings, 64×64 (basit çizgi resimler, 64×64)
const PICTURES = {
  // three people side by side (yan yana üç kişi)
  groups: (
    <>
      <circle cx="32" cy="22" r="8" />
      <path d="M18 50 Q18 36 32 36 Q46 36 46 50" />
      <circle cx="14" cy="28" r="5.5" className="soft" />
      <path d="M4 48 Q4 39 14 39 Q19 39 21.5 41.5" className="soft" />
      <circle cx="50" cy="28" r="5.5" className="soft" />
      <path d="M60 48 Q60 39 50 39 Q45 39 42.5 41.5" className="soft" />
    </>
  ),
  // a receipt with a zigzag bottom (alt kenarı zikzak bir fiş)
  expenses: (
    <>
      <path d="M16 8 H48 V54 L43 50 L38 54 L32 50 L26 54 L21 50 L16 54 Z" />
      <path d="M23 20 H41 M23 28 H41 M23 36 H33" className="soft" />
    </>
  ),
  // a circle with a tick (tikli daire)
  even: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="M22 32 L29 39 L42 25" />
    </>
  ),
};

export default function EmptyState({ picture, title, children }) {
  return (
    <div className="empty-state">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {PICTURES[picture]}
        </g>
      </svg>
      <p className="empty-title">{title}</p>
      {children && <div className="empty-text">{children}</div>}
    </div>
  );
}
