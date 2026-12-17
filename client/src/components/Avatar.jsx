// Avatar.jsx — a round badge with a person's initials (kişinin baş harfleriyle yuvarlak rozet)

// Soft background / dark text pairs; the same person always gets the same colour
// (Açık zemin / koyu yazı çiftleri; aynı kişi her zaman aynı rengi alır)
const COLORS = [
  ['#e8f0fe', '#1f4fb8'],
  ['#e3f5f1', '#13664f'],
  ['#fdf0e1', '#8f4a06'],
  ['#f3e8fd', '#6b2fa3'],
  ['#fde8ec', '#a3243d'],
  ['#e6f4fb', '#145f80'],
];

// "Talha Yılmaz" → "TY", "Ali" → "A" (tr-TR so that "i" becomes "İ") (tr-TR: "i" harfi "İ" olur)
function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0]?.[0] ?? '?');
  return letters.toLocaleUpperCase('tr-TR');
}

export default function Avatar({ id, name, size = 32 }) {
  const [background, color] = COLORS[Math.abs(Number(id) || 0) % COLORS.length];
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background, color, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
