/** The app icon: an indigo ring with a magenta dot on yellow, the same as `public/icon.svg`. */
export function AppIcon({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="112" fill="#fbb724" />
      <circle cx="256" cy="256" r="118" fill="none" stroke="#161468" strokeWidth="58" />
      <circle cx="256" cy="256" r="38" fill="#fd16ba" />
    </svg>
  );
}

/** The name written as the logo: the O is a ring with a dot, a location pin. It takes the text colour. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`wordmark ${className ?? ""}`} aria-label="Onde" role="img">
      <span className="wordmark-o" aria-hidden />
      <span aria-hidden>nde</span>
    </span>
  );
}
