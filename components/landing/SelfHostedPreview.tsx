"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { trackConversion } from "@/lib/analytics";

export interface PreviewVideo {
  /** Path under /public, e.g. /videos/bakso.mp4. Vertical 9:16, H.264 with faststart. */
  src: string;
  /** Still frame shown before the tap. */
  poster: string;
  /** Text on the thumbnail. */
  label: string;
}

/**
 * Click-to-play preview for a vertical (9:16) video hosted in /public.
 * Before the tap it shows a 16:9 crop of the poster, so the buy button stays
 * on the first screen. After the tap it grows to 9:16 (capped at 80vh) and
 * plays. Nothing but the poster loads until the tap.
 */
export function SelfHostedPreview({ video, title, courseSlug }: { video: PreviewVideo; title: string; courseSlug?: string }) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="mx-auto aspect-[9/16] max-h-[80vh] overflow-hidden rounded-[18px] border-[3px] border-ink bg-ink">
        <video
          src={video.src}
          poster={video.poster}
          title={title}
          autoPlay
          controls
          playsInline
          preload="auto"
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  // Words never sit on the photo: the label has its own navy strip under it.
  return (
    <button
      type="button"
      onClick={() => {
        setPlaying(true);
        trackConversion("video_play", courseSlug);
      }}
      className="group block w-full cursor-pointer overflow-hidden rounded-[18px] border-[3px] border-ink bg-ink text-left"
      aria-label={`Putar video: ${title}`}
    >
      <span className="relative block aspect-video">
        <Image
          src={video.poster}
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 720px"
          className="object-cover object-[50%_12%]"
        />
        <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-ink text-white shadow-[0_4px_14px_rgb(0_0_0/0.35)] group-active:scale-95">
          <Play className="ml-1 h-9 w-9 fill-current" aria-hidden="true" />
        </span>
      </span>
      <span className="flex items-center gap-3 px-4 py-3 text-lg font-bold leading-snug text-white">
        <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
        {video.label}
      </span>
    </button>
  );
}
