/* Original decorations in red, white and blue: chunky outlined shapes, stars and stripes,
   used sparingly on hero banners and empty states. */

type Props = { className?: string };

const STAR = "M0 -10 L2.9 -4 L9.5 -3.1 L4.7 1.5 L5.9 8.1 L0 5 L-5.9 8.1 L-4.7 1.5 L-9.5 -3.1 L-2.9 -4 Z";

function Star({ x, y, size = 1, fill }: { x: number; y: number; size?: number; fill: string }) {
  return <path d={STAR} transform={`translate(${x} ${y}) scale(${size})`} fill={fill} />;
}

export function ShapeCluster({ className }: Props) {
  return (
    <svg viewBox="0 0 220 140" className={className} aria-hidden="true" fill="none">
      <g stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
        {/* half-circle with stripes */}
        <clipPath id="ds-half">
          <path d="M18 120 a42 42 0 0 1 84 0 Z" />
        </clipPath>
        <g clipPath="url(#ds-half)" stroke="none">
          <rect x="18" y="78" width="84" height="42" fill="var(--star)" />
          {[84, 96, 108].map((y) => (
            <rect key={y} x="18" y={y} width="84" height="6" fill="var(--flag-red)" />
          ))}
        </g>
        <path d="M18 120 a42 42 0 0 1 84 0 Z" />
        <rect x="112" y="18" width="46" height="46" rx="10" fill="var(--ds-blue)" transform="rotate(12 135 41)" />
        <circle cx="186" cy="98" r="22" fill="var(--flag-red)" />
        <circle cx="56" cy="34" r="13" fill="var(--ds-sky)" />
        <Star x={150} y={112} size={1.5} fill="var(--star)" />
        <Star x={186} y={98} size={1.1} fill="var(--star)" />
      </g>
      <g fill="var(--ink)">
        <circle cx="196" cy="30" r="3" />
        <circle cx="208" cy="30" r="3" />
        <circle cx="196" cy="42" r="3" />
        <circle cx="208" cy="42" r="3" />
      </g>
    </svg>
  );
}

export function StarRow({ className }: Props) {
  return (
    <svg viewBox="0 0 96 32" className={className} aria-hidden="true">
      <g stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round">
        <Star x={16} y={17} size={1.4} fill="var(--ds-blue)" />
        <Star x={48} y={17} size={1.4} fill="var(--star)" />
        <Star x={80} y={17} size={1.4} fill="var(--flag-red)" />
      </g>
    </svg>
  );
}

export function Logo({ className, withWord = true }: Props & { withWord?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="11" fill="var(--ds-blue)" stroke="var(--ink)" strokeWidth="2.5" />
        {/* a "pulse" line: information flowing up from the grassroots */}
        <path d="M8 24 h6 l3 -8 l5 14 l4 -10 l2 4 h4" fill="none" stroke="#fff" strokeWidth="3"
          strokeLinecap="round" strokeLinejoin="round" />
        <path d={STAR} transform="translate(30.5 10.5) scale(0.55)" fill="var(--flag-red)" stroke="#fff" strokeWidth="2" />
      </svg>
      {withWord && (
        <span className="text-xl font-bold tracking-tight">
          Demo<span className="text-blue">Sense</span>
        </span>
      )}
    </span>
  );
}
