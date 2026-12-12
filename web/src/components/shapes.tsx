type Props = { className?: string };

/** DemoSense mark: a pulse line (information flowing up from the grassroots) in a blue circle. */
export function Logo({ className, withWord = true }: Props & { withWord?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="var(--ds-blue)" />
        <path d="M5 17.5h5l2.5-6.5 4 12 3-8.5 1.5 3H27" fill="none" stroke="#fff" strokeWidth="2.4"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {withWord && <span className="hidden text-lg font-bold tracking-tight sm:inline">demosense</span>}
    </span>
  );
}
