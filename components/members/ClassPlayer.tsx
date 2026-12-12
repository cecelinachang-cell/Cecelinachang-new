"use client";

import { useState } from "react";
import MuxPlayer from "@mux/mux-player-react/lazy";
import { cn } from "@/lib/utils";

export interface PlayableVideo {
  title: string;
  playbackId: string;
  aspectRatio?: string;
  /** Signed tokens; absent only for the public demo video in a preview. */
  tokens?: { playback: string; thumbnail: string; storyboard: string };
}

/**
 * The class video. One part plays straight away; a class in several parts
 * gets large part buttons above the player, so nobody hunts for a playlist.
 */
export function ClassPlayer({ classTitle, videos }: { classTitle: string; videos: PlayableVideo[] }) {
  const [index, setIndex] = useState(0);
  const current = videos[index];

  return (
    <div>
      {videos.length > 1 && (
        <div role="group" aria-label="Bagian kelas" className="mb-4 grid gap-2">
          {videos.map((v, i) => (
            <button
              key={v.playbackId}
              type="button"
              onClick={() => setIndex(i)}
              aria-pressed={i === index}
              className={cn(
                "tap-target min-h-14 rounded-xl border-2 px-4 py-3 text-left text-lg font-bold",
                i === index ? "border-kecap bg-kecap text-white" : "border-steel-line bg-white text-kecap",
              )}
            >
              {v.title}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-xl bg-kecap">
        <MuxPlayer
          key={current.playbackId}
          playbackId={current.playbackId}
          tokens={current.tokens}
          streamType="on-demand"
          accentColor="#C8231B"
          primaryColor="#FFFFFF"
          playbackRates={[0.75, 1, 1.25]}
          disableCookies
          metadata={{ video_title: videos.length > 1 ? `${classTitle} – ${current.title}` : classTitle }}
          title={videos.length > 1 ? current.title : undefined}
          style={{ aspectRatio: current.aspectRatio ?? "16 / 9", width: "100%", maxHeight: "80vh", display: "block" }}
        />
      </div>
    </div>
  );
}
