// Logo.jsx — the Bölüşelim mark: a round bill with one share taken out (bir payı ayrılmış yuvarlak hesap)
export default function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo">
      {/* the rest of the bill (hesabın geri kalanı) */}
      <path d="M16 16 L27.26 22.5 A13 13 0 1 1 16.0 3.0 Z" fill="var(--accent)" />
      {/* one share, pulled out a little (biraz dışarı çekilmiş bir pay) */}
      <path d="M16 16 L16.0 3.0 A13 13 0 0 1 27.26 22.5 Z" fill="#7aa5f5" transform="translate(1.91 -1.1)" />
    </svg>
  );
}
