"use client";

import { Send } from "lucide-react";
import { trackConversion } from "@/lib/analytics";
import { cn } from "@/lib/utils";

interface ShareAskProps {
  courseSlug: string;
  label: string;
  /** The finished message, price and page address already filled in. */
  message: string;
  className?: string;
}

/**
 * "Ask your husband or child first": opens WhatsApp's own contact picker with
 * a ready message about the class. For buyers who do not decide money alone;
 * in the 3 Dec 2026 buyer panel none of them paid the same day. A plain link
 * with no number, so she picks who gets it. Reaches Meta as LP_ShareFamily,
 * a custom event that never feeds ad optimisation.
 */
export function ShareAsk({ courseSlug, label, message, className }: ShareAskProps) {
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackConversion("share_family", courseSlug)}
      className={cn(
        "tap-target inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-kecap bg-white px-4 py-3 text-center text-lg font-bold text-kecap transition-colors hover:bg-kecap/5 active:bg-kecap/10 sm:w-auto",
        className,
      )}
    >
      <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
      {label}
    </a>
  );
}
