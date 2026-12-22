import { waLink } from '@/lib/links';
import { orderHelpMessage } from '@/lib/ownCheckout';

/**
 * The reminder for an order made on our page (/daftar) that is not paid yet.
 * Step 1 goes about an hour after the order, step 2 the next day, and never a
 * third. It gives the payment details again (or a way to make a new code when
 * the old one ran out) and offers help. No discount and no made-up hurry: the
 * only deadline named is the one the bank code really has.
 */
export interface UnpaidEmailInput {
  step: 1 | 2;
  /** "Kelas Bakso Sapi Premium" */
  classTitle: string;
  /** The class's price as the site shows it, for the WhatsApp help text. */
  price: string;
  /** Still payable: how. Null when the code ran out. */
  pay: { bank: string | null; vaNumber: string | null; total: string; deadline: string | null } | null;
  /** Opens the order's payment screen again, or the form when the code ran out. */
  payLink: string;
  stopLink: string;
}

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildUnpaidEmail(o: UnpaidEmailInput): { subject: string; html: string; text: string } {
  const subject = o.step === 1 ? `Pembayaran ${o.classTitle} belum selesai` : `Masih mau ikut ${o.classTitle}?`;
  const opening =
    o.step === 1
      ? `Kakak sempat daftar ${o.classTitle}, tapi pembayarannya belum masuk.`
      : `Pesanan Kakak untuk ${o.classTitle} masih belum dibayar.`;
  const status = o.pay
    ? o.pay.deadline
      ? `Kode bayarnya masih berlaku sampai ${o.pay.deadline}.`
      : 'Pesanannya masih bisa dibayar.'
    : 'Kode bayarnya sudah habis waktunya, tapi Kakak bisa buat kode baru. Isi namanya sekali lagi, lalu pilih cara bayar.';
  const va = o.pay?.vaNumber ? o.pay.vaNumber.replace(/(.{4})(?=.)/g, '$1 ') : null;
  const bank = o.pay?.bank ? `Virtual Account ${o.pay.bank}` : 'Nomor Virtual Account';
  const button = o.pay ? 'Lanjut Bayar' : 'Buat Kode Bayar Baru';
  const help = waLink(orderHelpMessage(o.classTitle, o.price));
  const last = o.step === 2 ? 'Ini email terakhir soal pesanan ini. Kalau memang tidak jadi, tidak apa-apa, Kak.' : null;

  const box = va
    ? `
  <div style="margin:0 0 24px;padding:18px 20px;border:2px solid #13294B;border-radius:12px;background:#ffffff;">
    <p style="font-size:17px;line-height:1.4;margin:0 0 4px;color:#3A4E68;">${esc(bank)}</p>
    <p style="font-size:23px;line-height:1.4;font-weight:bold;margin:0 0 12px;">${esc(va)}</p>
    <p style="font-size:17px;line-height:1.4;margin:0 0 4px;color:#3A4E68;">Jumlah</p>
    <p style="font-size:23px;line-height:1.4;font-weight:bold;margin:0;">${esc(o.pay!.total)}</p>
  </div>`
    : '';
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#EEF2F6;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">Halo Kak,</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 12px;">${esc(opening)}</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 20px;">${esc(status)}</p>${box}
  <a href="${esc(o.payLink)}" style="display:block;background:#1A7F37;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">${button}</a>
  <p style="font-size:18px;line-height:1.5;margin:24px 0 0;">Ada yang bikin bingung waktu bayar? <a href="${esc(help)}" style="color:#13294B;font-weight:bold;">Tanya lewat WhatsApp</a> atau balas email ini, nanti dibantu pelan-pelan.</p>
  <p style="font-size:16px;line-height:1.5;margin:20px 0 0;color:#3A4E68;">Sudah bayar? Abaikan email ini. Kelasnya terbuka sendiri, dan linknya dikirim ke email ini.</p>${
    last ? `\n  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">${last}</p>` : ''
  }
  <p style="font-size:16px;line-height:1.5;margin:20px 0 0;color:#3A4E68;">Kelas Online Cece Lina Chang<br>cecelinachang.com</p>
  <p style="font-size:14px;line-height:1.5;margin:20px 0 0;color:#3A4E68;">Tidak mau dapat email dari Cece lagi? <a href="${esc(o.stopLink)}" style="color:#3A4E68;">Berhenti</a></p>
</div></body></html>`;
  const text = [
    'Halo Kak,',
    `${opening}\n${status}`,
    va ? `${bank}: ${va}\nJumlah: ${o.pay!.total}` : null,
    `${button}:\n${o.payLink}`,
    `Ada yang bikin bingung waktu bayar? Balas email ini, atau tanya lewat WhatsApp:\n${help}`,
    'Sudah bayar? Abaikan email ini. Kelasnya terbuka sendiri, dan linknya dikirim ke email ini.',
    last,
    'Kelas Online Cece Lina Chang\ncecelinachang.com',
    `Tidak mau dapat email dari Cece lagi? ${o.stopLink}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { subject, html, text };
}
