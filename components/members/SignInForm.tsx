"use client";

import { useId, useRef, useState } from "react";
import { MailCheck, MessageCircle } from "lucide-react";
import { primaryButton, quietButton, textLink, h2 } from "@/components/members/styles";
import { waLink } from "@/lib/links";
import { cn } from "@/lib/utils";

type Phase = { name: "form" } | { name: "sending" } | { name: "sent"; email: string; previewLink?: string };

const HELP_MESSAGE = "Halo Cece, saya sudah beli kelas tapi belum bisa masuk ke Kelas Saya di website.";

/** Notes after a sign-in that came back without signing in (`/belajar?masuk=…`). */
const NOTICES: Record<string, string> = {
  "google-kosong":
    "Akun Google yang kamu pilih belum punya kelas. Pilih akun Google lain, atau tulis email yang kamu pakai waktu membeli.",
  "google-gagal": "Masuk dengan Google belum berhasil. Coba sekali lagi, atau minta link masuk lewat email di bawah.",
  pesanan:
    "Pembayaranmu belum bisa kami pastikan. Tunggu beberapa menit, lalu masuk dengan email yang kamu tulis waktu membeli.",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Sign-in for "Kelas Saya": the buyer types the email they bought with and
 * gets a link by email. One field, one button, and a plain next step.
 */
export function SignInForm({
  linkExpired = false,
  googleHref,
  googleInAppNote = false,
  notice,
  kelas,
}: {
  linkExpired?: boolean;
  /** Shown as the main way in when Google sign-in is set up and this browser allows it. */
  googleHref?: string;
  /** Google sign-in is set up, but this is an app's built-in browser, where Google refuses it. */
  googleInAppNote?: boolean;
  /** `?masuk=` reason from a sign-in that came back unfinished. */
  notice?: string;
  /** The class they came to watch: the emailed link opens it directly. */
  kelas?: string;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(
    linkExpired ? "Link masuk tadi sudah tidak berlaku. Minta link baru di bawah ini." : (notice && NOTICES[notice]) || null,
  );
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const honeypot = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value.includes("@")) {
      setError("Tulis alamat email lengkap, contoh: namakamu@gmail.com");
      return;
    }
    setError(null);
    setPhase({ name: "sending" });
    try {
      const res = await fetch("/api/belajar/masuk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, kelas, website: honeypot.current?.value ?? "" }),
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
        <h2 className={cn(h2, "mt-3")}>Cek email kamu sekarang</h2>
        <p className="mt-3 text-xl leading-relaxed">
          Kami kirim link masuk ke <strong className="break-all">{phase.email}</strong>.
        </p>
        <ol className="mt-5 space-y-3 text-lg leading-snug">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">1</span>
            <span>Buka aplikasi email di HP ini, misalnya Gmail.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">2</span>
            <span>Buka email dari Cece Lina Chang. Kalau belum ada, lihat juga di folder Promosi.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kecap font-bold text-white">3</span>
            <span>Ketuk tombol hijau <strong>Masuk ke Kelas Saya</strong>.</span>
          </li>
        </ol>
        {phase.previewLink && (
          <a href={phase.previewLink} className={cn(primaryButton, "mt-6")}>
            Preview: buka link masuk
          </a>
        )}
        <button type="button" onClick={() => setPhase({ name: "form" })} className={cn(quietButton, "mt-6")}>
          Salah tulis email? Ulangi
        </button>
        <div className="mt-5">{help}</div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      {googleHref && (
        <div className="mb-8">
          <a
            href={googleHref}
            className="flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-[3px] border-ink bg-white px-4 text-xl font-extrabold text-ink no-underline hover:bg-band focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-mie"
          >
            <GoogleMark />
            Masuk dengan Google
          </a>
          <p className="mt-2 text-lg leading-snug text-steel">Pilih akun Google yang kamu pakai waktu beli kelas. Tidak perlu kata sandi.</p>
          <p className="mt-8 border-t-2 border-line pt-5 text-lg text-steel">Atau, kami kirim link masuk ke email kamu:</p>
        </div>
      )}
      {googleInAppNote && (
        <p className="mb-6 rounded-xl bg-band p-4 text-lg leading-snug">
          Mau masuk pakai akun Google? Tombolnya hanya muncul kalau halaman ini dibuka di Chrome atau Safari, bukan dari dalam WhatsApp,
          Instagram, atau Facebook.
        </p>
      )}
      <label htmlFor={inputId} className="block text-xl font-bold">
        Email yang kamu pakai waktu beli kelas
      </label>
      <p id={hintId} className="mt-1 text-lg leading-snug text-steel">
        Kami kirim link masuk ke email ini. Tidak perlu kata sandi.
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
      <details className="mt-4 text-lg leading-snug">
        <summary className="link min-h-12 cursor-pointer py-2">Lupa email yang dipakai?</summary>
        <p className="mt-2">
          Lihat email bukti bayar dari Lynk.id: alamat yang menerimanya adalah yang kamu pakai. Di HP Android, alamat Gmail kamu ada di
          <strong> Pengaturan</strong>, lalu <strong>Google</strong>, di bagian paling atas.
        </p>
      </details>
      <button type="submit" disabled={phase.name === "sending"} className={cn(googleHref ? quietButton : primaryButton, "mt-6")}>
        {phase.name === "sending" ? "Sedang mengirim…" : "Kirim link masuk"}
      </button>
      <div className="mt-5">{help}</div>
    </form>
  );
}
