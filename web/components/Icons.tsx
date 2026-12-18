// Logo mark and step icons generated with Figma AI (file "SPOTTER web elements"), redrawn to take the text color.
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

const line = { stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Step 1: a seated student inside a person box. */
export function IconDetect({ size = 24, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path d="M4 3H44V45H4V3Z" {...line} />
      <path d="M24 11C24 13.2091 22.2091 15 20 15C17.7909 15 16 13.2091 16 11C16 8.79086 17.7909 7 20 7C22.2091 7 24 8.79086 24 11Z" {...line} />
      <path d="M32 27H28L25 19H15L13 27H18M20 19V33H28V40H31" {...line} />
      <path d="M10 27H38M35 27V40" {...line} />
      <path d="M12 32V35H23M15 35V40" {...line} />
    </svg>
  );
}

/** Step 2: the three crops (body, hands, head) of one person. */
export function IconCrops({ size = 24, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path d="M5 5H43V43H5V5Z" {...line} />
      <path d="M13 16H35V38H13V16Z" {...line} />
      <path d="M18 2H30V14H18V2Z" {...line} />
      <path d="M27 8C27 9.65685 25.6569 11 24 11C22.3431 11 21 9.65685 21 8C21 6.34315 22.3431 5 24 5C25.6569 5 27 6.34315 27 8Z" {...line} />
      <path d="M17 27L19 21C19.6667 19.6667 20.6667 19 22 19H26C27.3333 19 28.3333 19.6667 29 21L31 27" {...line} />
      <path d="M21 24V29M21 29L20 35M21 29H27M27 24V29M27 29L28 35" {...line} />
    </svg>
  );
}

/** Step 3: a strip of seconds with two raised for a human to review. */
export function IconReview({ size = 24, className }: P) {
  const low = [3, 8.5, 14, 30.5, 36, 41.5];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path d="M15 17C17.5 13.5 20.5 12 24 12C27.5 12 30.5 13.5 33 17C30.5 20.5 27.5 22 24 22C20.5 22 17.5 20.5 15 17Z" {...line} />
      <circle cx="24" cy="17" r="2.5" {...line} />
      {low.map((x) => <rect key={x} x={x} y="30" width="4" height="6" rx="1.5" {...line} />)}
      <rect x="19.5" y="27" width="4" height="12" rx="1.5" {...line} />
      <rect x="25" y="27" width="4" height="12" rx="1.5" {...line} />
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
