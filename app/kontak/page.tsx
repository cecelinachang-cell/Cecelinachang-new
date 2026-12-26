"use client";

import { useState } from 'react';
import { MessageCircle, Mail, MapPin, Send, CheckCircle2 } from 'lucide-react';
import Faq from '@/components/Faq';
import { OfficialNumbers } from '@/components/site/OfficialNumbers';
import { STORE } from '@/lib/localStore';
import { CONTACT_EMAIL, waLink } from '@/lib/links';

export default function KontakPage() {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'submitting') return;
    setStatus('submitting');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, whatsapp, message, website }),
      });
      if (!res.ok) throw new Error('failed');
      setStatus('sent');
      setName('');
      setWhatsapp('');
      setMessage('');
    } catch {
      setStatus('error');
    }
  };

  const field = "w-full min-h-14 rounded-[12px] border-2 border-steel-line bg-white px-4 py-3 text-lg text-ink placeholder:text-ink-soft focus:border-ink";

  return (
    <div className="pb-4">
      <section className="border-b-[3px] border-ink bg-band px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] sm:text-[2.875rem]">Hubungi Cece</h1>
          <p className="mt-3 text-xl leading-relaxed">
            Tanya soal resep, alat masak, atau cara daftar kelas. Paling cepat lewat WhatsApp.
          </p>
          <a href={waLink('Halo Cece, saya mau tanya.\n\nNama saya: ')} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5 w-full sm:w-auto sm:px-8">
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Chat WhatsApp <span className="whitespace-nowrap">{STORE.phoneDisplay}</span>
          </a>
          <p className="mt-2 text-lg">Admin membalas jam 09.00–17.00.</p>
        </div>
      </section>

      <div className="mx-auto grid max-w-3xl gap-10 px-4 pt-8 sm:px-6">
        <OfficialNumbers />

        <section aria-labelledby="alamat" className="space-y-5 text-lg leading-relaxed">
          <h2 id="alamat" className="text-[1.75rem] font-extrabold leading-tight">Alamat dan email</h2>
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-extrabold">{STORE.name}</p>
              <a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer" className="link font-normal">
                {STORE.addressLine}
              </a>
              <p className="mt-1">Sabtu 10.00–13.30. Minggu tutup. Senin buka pukul 10.00. Mau lihat unit? Janjian dulu lewat WhatsApp.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="mt-1 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-extrabold">Email</p>
              <a href={`mailto:${CONTACT_EMAIL}`} className="link inline-flex min-h-12 items-center font-normal">{CONTACT_EMAIL}</a>
            </div>
          </div>
        </section>

        <section aria-labelledby="kirim-pesan" className="plate p-5 sm:p-6">
          <h2 id="kirim-pesan" className="text-[1.75rem] font-extrabold leading-tight">Atau tulis pesan di sini</h2>
          <p className="mt-2 text-lg">Balasannya dikirim ke WhatsApp kamu.</p>
          {status === 'sent' ? (
            <div role="status" className="mt-5 flex items-start gap-3 rounded-[12px] bg-green-soft p-4 text-lg">
              <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-green" aria-hidden="true" />
              <p><strong>Pesan terkirim.</strong> Admin akan membalas lewat WhatsApp.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              <input
                type="text"
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
              <div>
                <label htmlFor="name" className="mb-2 block text-lg font-extrabold">Nama</label>
                <input type="text" id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="whatsapp" className="mb-2 block text-lg font-extrabold">Nomor WhatsApp</label>
                <input
                  type="tel"
                  id="whatsapp"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className={field}
                  placeholder="0812 3456 7890"
                />
              </div>
              <div>
                <label htmlFor="message" className="mb-2 block text-lg font-extrabold">Pesan</label>
                <textarea id="message" rows={5} required value={message} onChange={(e) => setMessage(e.target.value)} className={`${field} resize-y`} />
              </div>
              <button type="submit" disabled={status === 'submitting'} className="btn-secondary w-full disabled:cursor-wait">
                <Send className="h-5 w-5 shrink-0" aria-hidden="true" /> {status === 'submitting' ? 'Mengirim…' : 'Kirim pesan'}
              </button>
              {status === 'error' && (
                <p role="alert" className="text-lg font-bold text-red-deep">Pesannya belum terkirim. Coba lagi, atau chat WhatsApp di atas.</p>
              )}
            </form>
          )}
        </section>
      </div>

      <Faq categories={['general', 'shipping', 'course', 'refund']} />
    </div>
  );
}
