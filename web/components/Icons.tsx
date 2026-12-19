// Logo mark: a CCTV camera in a navy tile with an amber lens, drawn for SPOTTER on 2026-12-20.
type P = { size?: number; className?: string };

export function LogoMark({ size = 30, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="8" fill="var(--color-primary)" />
      <g transform="translate(16 16) scale(0.9) translate(-16.3 -14.2)">
        <rect x="8.5" y="8" width="16" height="8.5" rx="2.5" transform="rotate(22 16.5 12)" fill="#fff" />
        <path d="M11.5 15.5 L10.5 21 H7.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="5" y="17" width="3" height="8" rx="1.5" fill="#fff" />
        <circle cx="23.4" cy="15.1" r="2.6" fill="var(--color-accent)" stroke="var(--color-primary)" />
      </g>
    </svg>
  );
}

export function IconArrow({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
