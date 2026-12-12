"use client";

import { useId, useRef, useState } from "react";
import { MailCheck, MessageCircle } from "lucide-react";
import { primaryButton, quietButton, textLink, h2 } from "@/components/members/styles";
import { waLink } from "@/lib/links";
import { cn } from "@/lib/utils";

type Phase = { name: "form" } | { name: "sending" } | { name: "sent"; email: string; previewLink?: string };

const HELP_MESSAGE = "Halo Cece, saya sudah beli kelas tapi belum bisa masuk ke Kelas Saya di website.";

/**
 * Sign-in for "Kelas Saya": the buyer types the Gmail they bought with and
 * gets a link by email. One field, one button, and a plain next step.
 */
export function SignInForm({ linkExpired = false }: { linkExpired?: boolean }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(linkExpired ? "Link masuk tadi sudah tidak berlaku. Minta link baru di bawah ini." : null);
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const honeypot = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value.includes("@")) {
      setError("Tulis alamat Gmail lengkap, contoh: namakamu@gmail.com");
      return;
    }
    setError(null);
    setPhase({ name: "sending" });
    try {
      const res = await fetch("/api/belajar/masuk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, website: honeypot.current?.value ?? "" }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; previewLink?: string } | null;
      if (json?.ok) {
        setPhase({ name: "sent", email: value.toLowerCase(), previewLink: json.previewLink });
        return;
      }
      setError(json?.error || "Maaf, ada gangguan. Coba lagi sebentar lagi.");
    } catch {
      setError("Sambungan internet terputus. Periksa sinyal, lalu tekan tombolnya sekali lagi.");
    }
    setPhase({ name: "form" });
  }

  const help = (
    <a href={waLink(HELP_MESSAGE)} target="_blank" rel="noopener noreferrer" className={cn("tap-target inline-flex min-h-12 items-center gap-2", textLink)}>
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      Tidak bisa masuk? Tanya Cece lewat WhatsApp
    </a>
  );

  if (phase.name === "sent") {
    return (
      <div aria-live="polite">
        <MailCheck className="h-12 w-12 text-seledri" strokeWidth={2.25} aria-hidden="true" />
        <h2 className={cn(h2, "mt-3")}>Cek Gmail kamu sekarang</h2>
        <p className="mt-3 text-xl leading-relaxed">
          Kami kirim link masuk ke <strong className="break-all">{phase.email}</strong>.
        </p>
        <ol className="mt-5 space-y-3 text-lg leading-snug">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">1</span>
            <span>Buka aplikasi Gmail di HP ini.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">2</span>
            <span>Buka email dari Cece Lina Chang. Kalau belum ada, lihat juga di folder Promosi.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">3</span>
            <span>Ketuk tombol merah <strong>Masuk ke Kelas Saya</strong>.</span>
          </li>
        </ol>
        {phase.previewLink && (
          <a href={phase.previewLink} className={cn(primaryButton, "mt-6")}>
            Preview: buka link masuk
          </a>
        )}
        <button type="button" onClick={() => setPhase({ name: "form" })} className={cn(quietButton, "mt-6")}>
          Salah tulis Gmail? Ulangi
        </button>
        <div className="mt-5">{help}</div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={inputId} className="block text-xl font-bold">
        Gmail yang kamu pakai waktu beli kelas
      </label>
      <p id={hintId} className="mt-1 text-lg leading-snug text-steel">
        Kami kirim link masuk ke Gmail ini. Tidak perlu kata sandi.
      </p>
      <input
        id={inputId}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="namakamu@gmail.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (error) setError(null);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, error ? errorId : null].filter(Boolean).join(" ")}
        className={cn(
          "mt-3 block h-16 w-full rounded-xl border-2 bg-white px-4 text-xl text-kecap caret-sambal placeholder:text-ink-soft focus:border-kecap focus:outline-3 focus:outline-offset-0 focus:outline-mie",
          error ? "border-sambal" : "border-steel-line",
        )}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-3 text-lg font-semibold leading-snug text-sambal-deep">
          {error}
        </p>
      )}
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
      <button type="submit" disabled={phase.name === "sending"} className={cn(primaryButton, "mt-6")}>
        {phase.name === "sending" ? "Sedang mengirim…" : "Kirim link masuk"}
      </button>
      <div className="mt-5">{help}</div>
    </form>
  );
}
