"use client";

import { useRef, useState } from "react";
import MuxPlayer from "@mux/mux-player-react/lazy";
import type { Cue } from "@/app/data/captions";
import type { VideoChapter } from "@/app/data/class-videos";
import { cn } from "@/lib/utils";

export interface PlayableVideo {
  title: string;
  playbackId: string;
  aspectRatio?: string;
  /** Signed tokens; absent only for the public demo video in a preview. */
  tokens?: { playback: string; thumbnail: string; storyboard: string };
  chapters?: VideoChapter[];
  /** Indonesian captions, handed over by the server only to a buyer who owns the class. */
  cues?: Cue[];
}

/** The player element's methods we use (Mux Player adds chapters and text tracks to its video). */
type PlayerEl = {
  addChapters?: (c: { startTime: number; value: string }[]) => unknown;
  /** The <mux-video> inside the player, and the plain <video> inside that. */
  media?: { nativeEl?: HTMLVideoElement };
};

/** Adds the chapter marks and the "Teks Indonesia" captions once the video is ready. */
function addTracks(el: PlayerEl | null, video: PlayableVideo) {
  if (!el) return;
  if (video.chapters?.length) {
    el.addChapters?.(video.chapters.map((c) => ({ startTime: c.startTime, value: c.title })));
  }
  // A <track> with no file loads nothing, and the browser then empties any
  // cues added by hand; so the captions become a WebVTT file made in the page.
  const native = el.media?.nativeEl;
  if (video.cues?.length && native && !native.querySelector("track[data-cece-captions]")) {
    const track = document.createElement("track");
    track.kind = "subtitles";
    track.label = "Teks Indonesia";
    track.srclang = "id";
    track.default = true;
    track.src = URL.createObjectURL(new Blob([toVtt(video.cues)], { type: "text/vtt" }));
    track.setAttribute("data-cece-captions", "");
    native.append(track);
  }
}

function vttTime(s: number): string {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const sec = ((ms % 60000) / 1000).toFixed(3).padStart(6, "0");
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${sec}`;
}

function toVtt(cues: Cue[]): string {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return "WEBVTT\n\n" + cues.map(([a, b, t]) => `${vttTime(a)} --> ${vttTime(b)}\n${esc(t)}`).join("\n\n") + "\n";
}

/** The player element's playback position (Mux Player exposes the media's). */
type TimedEl = PlayerEl & { currentTime: number; duration: number };

/** Where this phone stopped in a video, in whole seconds (0: from the start). */
const posKey = (playbackId: string) => `kelas_pos:${playbackId}`;

function readPos(playbackId: string): number {
  try {
    const v = Number(window.localStorage.getItem(posKey(playbackId)));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function writePos(playbackId: string, seconds: number): void {
  try {
    if (seconds > 0) window.localStorage.setItem(posKey(playbackId), String(Math.floor(seconds)));
    else window.localStorage.removeItem(posKey(playbackId));
  } catch {
    // No storage (private mode): the video simply starts from the beginning next time.
  }
}

/** 754 → "12:34". */
function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A spot worth going back to: past the first half minute, before the last. */
function resumable(at: number, duration: number): boolean {
  return at >= 30 && (!Number.isFinite(duration) || duration <= 0 || at < duration - 30);
}

/**
 * The class video. One part plays straight away; a class in several parts
 * gets large part buttons above the player, so nobody hunts for a playlist.
 *
 * A 30-minute class is often watched in pieces, so the phone remembers where
 * each video stopped and starts there next time, with a "Putar dari awal"
 * button right above the video.
 */
export function ClassPlayer({ classTitle, videos }: { classTitle: string; videos: PlayableVideo[] }) {
  const [index, setIndex] = useState(0);
  const current = videos[index];
  const playerRef = useRef<TimedEl | null>(null);
  const lastSave = useRef(0);
  const [resumedAt, setResumedAt] = useState<number | null>(null);

  function savePosition(el: TimedEl) {
    writePos(current.playbackId, resumable(el.currentTime, el.duration) ? el.currentTime : 0);
  }

  return (
    <div>
      {videos.length > 1 && (
        <div role="group" aria-label="Bagian kelas" className="mb-4 grid gap-2">
          {videos.map((v, i) => (
            <button
              key={v.playbackId}
              type="button"
              onClick={() => {
                setResumedAt(null);
                setIndex(i);
              }}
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
      {resumedAt !== null && (
        <p className="mb-3 flex flex-wrap items-center gap-x-4 text-lg leading-snug">
          <span>
            Lanjut dari menit <strong>{clock(resumedAt)}</strong>, tempat terakhir kamu berhenti.
          </span>
          <button
            type="button"
            className="link tap-target min-h-12 text-lg"
            onClick={() => {
              if (playerRef.current) playerRef.current.currentTime = 0;
              writePos(current.playbackId, 0);
              setResumedAt(null);
            }}
          >
            Putar dari awal
          </button>
        </p>
      )}
      <div className="overflow-hidden rounded-xl bg-kecap">
        <MuxPlayer
          key={current.playbackId}
          playbackId={current.playbackId}
          tokens={current.tokens}
          streamType="on-demand"
          accentColor="#1A7F37"
          primaryColor="#FFFFFF"
          playbackRates={[0.75, 1, 1.25]}
          disableCookies
          onLoadedMetadata={(e) => {
            const el = e.currentTarget as unknown as TimedEl;
            playerRef.current = el;
            addTracks(el, current);
            const saved = readPos(current.playbackId);
            if (resumable(saved, el.duration)) {
              el.currentTime = saved;
              setResumedAt(saved);
            } else {
              setResumedAt(null);
            }
          }}
          onTimeUpdate={(e) => {
            const now = Date.now();
            if (now - lastSave.current < 5000) return;
            lastSave.current = now;
            savePosition(e.currentTarget as unknown as TimedEl);
          }}
          onPause={(e) => savePosition(e.currentTarget as unknown as TimedEl)}
          onEnded={() => writePos(current.playbackId, 0)}
          metadata={{ video_title: videos.length > 1 ? `${classTitle} – ${current.title}` : classTitle }}
          title={videos.length > 1 ? current.title : undefined}
          style={{ aspectRatio: current.aspectRatio ?? "16 / 9", width: "100%", maxHeight: "80vh", display: "block" }}
        />
      </div>
    </div>
  );
}
