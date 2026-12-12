'use client';

import { MessageCircle } from 'lucide-react';
import { waLink } from '@/lib/links';
import { trackConversion } from '@/lib/analytics';
import { cn } from '@/lib/utils';

/** An underlined WhatsApp link that counts as a Contact for the pixel. */
export function AskCeceButton({
  message = 'Halo Cece, saya mau tanya soal kelas online dulu.',
  label = 'Tanya Cece di WhatsApp',
  className,
}: {
  message?: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={waLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackConversion('whatsapp_open')}
      className={cn('link inline-flex min-h-12 items-center gap-2 text-lg', className)}
    >
      <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
      {label}
    </a>
  );
}
