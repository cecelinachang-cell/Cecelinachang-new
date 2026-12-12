"use client";

import { Lock } from "lucide-react";
import { trackConversion } from "@/lib/analytics";
import { lynkCheckoutUrl, withAdTags } from "@/lib/lynk";
import { ownCheckoutPath, usesOwnCheckout } from "@/lib/ownCheckout";
import { parseIdr } from "@/lib/pixels";
import { useAdSearch } from "@/lib/useAdSearch";
import { cn } from "@/lib/utils";
import { QuizCta } from "./QuizCta";

interface PayNowCtaProps {
  courseSlug: string;
  courseTitle: string;
  price: string;
  label?: string;
  className?: string;
  /** "bar" is the compact button inside the sticky bar. */
  variant?: "primary" | "bar";
  tabIndex?: number;
}

/**
 * Straight to the Lynk checkout: ad traffic pays in one tap, no quiz and no
 * form first. The Sept ad got ~960 page loads and 0 sales when every button
 * led to the quiz. Ad tags ride along (lib/lynk withAdTags) and the tap
 * reaches Meta as InitiateCheckout. Courses not on Lynk fall back to the form.
 *
 * For the classes in NEXT_PUBLIC_OWN_CHECKOUT_SLUGS the button opens our own
 * order page instead (lib/ownCheckout.ts): same tap, same InitiateCheckout,
 * and the ad tags stay in the browser (lib/adTags) rather than in the link.
 */
export function PayNowCta({ courseSlug, courseTitle, price, label, className, variant = "primary", tabIndex }: PayNowCtaProps) {
  // Server render and hydration use the plain URL; the browser then adds the ad tags.
  const search = useAdSearch();
  const base = lynkCheckoutUrl(courseSlug, "landing_page");
  const text = label ?? `Bayar Sekarang · ${price}`;

  if (!base) return <QuizCta href="#daftar" label={`Daftar kelasnya · ${price}`} className={className} />;

  return (
    <a
      href={usesOwnCheckout(courseSlug) ? ownCheckoutPath(courseSlug) : withAdTags(base, search)}
      rel="noopener"
      tabIndex={tabIndex}
      onClick={() =>
        trackConversion("checkout_open", courseSlug, {
          contentName: courseTitle,
          contentType: "course",
          value: parseIdr(price),
        })
      }
      className={cn(
        variant === "primary"
          ? "btn-primary"
          : "tap-target inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-red px-3 py-3 text-center text-lg font-bold text-white active:bg-red-deep",
        className,
      )}
    >
      {/* The bar is narrow on a phone: the words fit on one line without the lock. */}
      {variant === "primary" && <Lock className="h-6 w-6 shrink-0" aria-hidden="true" />}
      {text}
    </a>
  );
}
