import { cn } from '@/lib/utils';

interface MarginaliaProps {
  children: React.ReactNode;
  className?: string;
  /** Kept for old call sites; the note is no longer tilted. */
  rotate?: number;
}

/**
 * A short side note. It used to be tilted handwriting; older readers found
 * the script hard to read, so it is now plain text in the site's one family.
 */
export function Marginalia({ children, className = '' }: MarginaliaProps) {
  return <span className={cn('inline-block max-w-full text-lg leading-snug text-ink-soft', className)}>{children}</span>;
}
