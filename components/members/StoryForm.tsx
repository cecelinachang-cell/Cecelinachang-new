"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Gift, PlayCircle } from "lucide-react";
import { h2, primaryButton, quietButton } from "@/components/members/styles";
import { cn } from "@/lib/utils";

type Option = { slug: string; title: string };
type Phase = { name: "form" } | { name: "sending" } | { name: "done"; href: string; giftTitle: string | null };

const AGE_RANGES = ["di bawah 40", "40-an", "50-an", "60 ke atas"];
const CONSENTS: { value: string; label: string }[] = [
  {
    value: "nama",
    label: "Boleh dipakai di website dan iklan Cece, dengan nama dan kotaku.",
  },
  {
    value: "anonim",
    label: "Boleh dipakai di website dan iklan Cece, tapi tanpa nama.",
  },
  { value: "privat", label: "Jangan ditampilkan, cukup untuk Cece." },
];

const field =
  "mt-2 block w-full rounded-xl border-2 border-steel-line bg-white px-4 text-xl text-kecap placeholder:text-ink-soft focus:border-kecap focus:outline-3 focus:outline-offset-0 focus:outline-mie";
const label = "block text-xl font-bold";
const hint = "mt-1 text-lg leading-snug text-steel";

/** Phone photos are 3–8 MB; this makes a JPEG of at most 1600 px (about 300–600 KB) before sending. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {
    // Some browsers cannot read every photo format; the original goes as it is.
  }
  return file;
}

/**
 * The story form in Kelas Saya: one photo of the buyer's own cooking, a few
 * short answers, and how it may be shown. The free class opens right after
 * sending, whatever the story says.
 */
export function StoryForm({ options, giftTitle, giftPrice }: { options: Option[]; giftTitle: string | null; giftPrice: string | null }) {
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState("");
  const photo = useRef<Blob | null>(null);
  const ids = {
    course: useId(),
    photo: useId(),
    story: useId(),
    headline: useId(),
    name: useId(),
    city: useId(),
    age: useId(),
    error: useId(),
  };

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    photo.current = await shrinkPhoto(file);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(photo.current as Blob);
    });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    data.delete("photo-pick");
    if (!photo.current) {
      setError("Tambahkan satu foto masakanmu.");
      return;
    }
    data.set("photo", photo.current, "foto.jpg");
    setError(null);
    setPhase({ name: "sending" });
    try {
      const res = await fetch("/api/belajar/testimoni", {
        method: "POST",
        body: data,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        href?: string;
        giftSlug?: string | null;
      } | null;
      if (json?.ok) {
        setPhase({
          name: "done",
          href: json.href ?? "/belajar",
          giftTitle: json.giftSlug ? giftTitle : null,
        });
        window.scrollTo({ top: 0 });
        return;
      }
      setError(json?.error ?? "Belum terkirim. Coba sekali lagi.");
    } catch {
      setError("Internet sedang putus. Coba kirim sekali lagi.");
    }
    setPhase({ name: "form" });
  }

  if (phase.name === "done") {
    return (
      <section aria-live="polite">
        <Gift className="h-12 w-12 text-seledri" strokeWidth={2.25} aria-hidden="true" />
        <h2 className={cn(h2, "mt-3")}>Terima kasih, ceritamu sudah sampai ke Cece</h2>
        {phase.giftTitle ? (
          <>
            <p className="mt-3 text-xl leading-relaxed">
              Hadiahmu, <strong>{phase.giftTitle}</strong>, sudah terbuka. Selamat mencoba!
            </p>
            <Link href={phase.href} className={cn(primaryButton, "mt-6")}>
              <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
              Tonton Hadiahnya
            </Link>
          </>
        ) : (
          <Link href="/belajar" className={cn(quietButton, "mt-6")}>
            Kembali ke Kelas Saya
          </Link>
        )}
      </section>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-describedby={error ? ids.error : undefined}>
      {giftTitle && (
        <p className="mb-8 rounded-xl border-2 border-ink bg-white p-4 text-xl leading-relaxed">
          Kirim satu foto masakanmu dan ceritakan hasilnya. Sebagai terima kasih, Cece kasih <strong>{giftTitle}</strong> gratis
          {giftPrice ? ` (biasanya ${giftPrice})` : ""}. Tulis jujur saja: apa pun isi ceritanya, hadiahnya tetap untukmu.
        </p>
      )}

      <label htmlFor={ids.course} className={label}>
        Kelas mana yang kamu masak?
      </label>
      <select
        id={ids.course}
        name="course"
        required
        defaultValue={options.length === 1 ? options[0].slug : ""}
        className={cn(field, "h-16")}
      >
        {options.length > 1 && (
          <option value="" disabled>
            Pilih kelas
          </option>
        )}
        {options.map((o) => (
          <option key={o.slug} value={o.slug}>
            {o.title}
          </option>
        ))}
      </select>

      <div className="mt-8">
        <span className={label}>Foto masakanmu</span>
        <p className={hint}>Foto hasil masakanmu sendiri. Boleh juga foto keluarga yang sedang makan.</p>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Foto yang kamu pilih" className="mt-3 max-h-80 w-full rounded-xl border-2 border-ink object-cover" />
        )}
        <label htmlFor={ids.photo} className={cn(quietButton, "mt-3 cursor-pointer")}>
          <Camera className="h-6 w-6 shrink-0" aria-hidden="true" />
          {preview ? "Ganti foto" : "Pilih foto"}
        </label>
        <input id={ids.photo} name="photo-pick" type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
      </div>

      <div className="mt-8">
        <label htmlFor={ids.story} className={label}>
          Ceritakan hasilnya
        </label>
        <p className={hint}>Misalnya: dulu susahnya di mana, hasilnya sekarang bagaimana, dan apa kata keluarga atau pembeli.</p>
        <textarea id={ids.story} name="story" required rows={6} maxLength={2000} className={cn(field, "py-3 leading-relaxed")} />
      </div>

      <div className="mt-8">
        <label htmlFor={ids.headline} className={label}>
          Satu kalimat untuk teman yang masih ragu <span className="font-normal text-steel">(boleh dikosongkan)</span>
        </label>
        <input id={ids.headline} name="headline" maxLength={200} className={cn(field, "h-16")} />
      </div>

      <fieldset className="mt-8">
        <legend className={label}>Boleh ditampilkan?</legend>
        <p className={hint}>Cece hanya memakai ceritamu sesuai pilihanmu di sini.</p>
        <div className="mt-3 space-y-3">
          {CONSENTS.map((c) => (
            <label
              key={c.value}
              className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border-2 border-steel-line bg-white p-4 text-lg leading-snug has-[:checked]:border-kecap has-[:checked]:bg-band"
            >
              <input
                type="radio"
                name="consent"
                value={c.value}
                required
                checked={consent === c.value}
                onChange={() => setConsent(c.value)}
                className="mt-1 h-6 w-6 shrink-0 accent-kecap"
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      {consent !== "privat" && (
        <div className="mt-8 grid gap-6">
          <div>
            <label htmlFor={ids.name} className={label}>
              Nama yang ditampilkan {consent === "anonim" && <span className="font-normal text-steel">(tidak ditampilkan)</span>}
            </label>
            <input
              id={ids.name}
              name="name"
              autoComplete="name"
              maxLength={60}
              placeholder="Contoh: Ibu Lina"
              className={cn(field, "h-16")}
            />
          </div>
          <div>
            <label htmlFor={ids.city} className={label}>
              Kota <span className="font-normal text-steel">(boleh dikosongkan)</span>
            </label>
            <input
              id={ids.city}
              name="city"
              autoComplete="address-level2"
              maxLength={60}
              placeholder="Contoh: Medan"
              className={cn(field, "h-16")}
            />
          </div>
          <div>
            <label htmlFor={ids.age} className={label}>
              Usia <span className="font-normal text-steel">(boleh dikosongkan)</span>
            </label>
            <select id={ids.age} name="age" defaultValue="" className={cn(field, "h-16")}>
              <option value="">Tidak usah</option>
              {AGE_RANGES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <label className="mt-8 flex cursor-pointer items-start gap-3 text-lg leading-snug">
        <input type="checkbox" name="own" value="ya" required className="mt-1 h-6 w-6 shrink-0 accent-kecap" />
        Ini masakan dan ceritaku sendiri, dan aku tahu Cece memberiku kelas gratis sebagai terima kasih.
      </label>

      {error && (
        <p id={ids.error} role="alert" className="mt-6 rounded-xl border-2 border-sambal bg-white p-4 text-lg font-bold text-sambal">
          {error}
        </p>
      )}

      <button type="submit" disabled={phase.name === "sending"} className={cn(primaryButton, "mt-8")}>
        {phase.name === "sending" ? "Mengirim…" : giftTitle ? "Kirim Cerita & Ambil Hadiah" : "Kirim Cerita"}
      </button>
    </form>
  );
}
