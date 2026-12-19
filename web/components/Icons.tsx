// Logo mark generated with Figma AI (file "SPOTTER web elements"), redrawn with the design tokens.
type P = { size?: number; className?: string };

export function LogoMark({ size = 28, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <g transform="translate(6 6)" stroke="var(--color-primary)" strokeWidth="6" strokeLinecap="square">
        <path d="M17 3H3V17" />
        <path d="M35 3H49V17" />
        <path d="M3 35V49H17" />
        <path d="M49 35V49H35" />
      </g>
      <circle cx="32" cy="29" r="10" fill="var(--color-accent)" />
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
