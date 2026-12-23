/**
 * The sign-in email for "Kelas Saya": one sentence, one big button. Built for
 * buyers over 40 reading on a phone: large type, the button text says what
 * happens, and the plain link sits underneath for mail apps that hide buttons.
 */
export function buildLoginEmail(link: string): { subject: string; html: string; text: string } {
  const subject = 'Link masuk ke Kelas Saya – Cece Lina Chang';
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#EEF2F6;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">Halo, ini link masuk ke Kelas Saya.</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 24px;">Ketuk tombol hijau di bawah. Kelas kamu langsung terbuka di website Cece, dan HP ini akan tetap masuk selama 6 bulan.</p>
  <a href="${link}" style="display:block;background:#1A7F37;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">Masuk ke Kelas Saya</a>
  <p style="font-size:16px;line-height:1.5;margin:24px 0 0;color:#3A4E68;">Link ini berlaku 1 jam. Kalau sudah lewat, minta link baru di cecelinachang.com/belajar.</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">Tidak merasa minta link ini? Abaikan saja email ini.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#3A4E68;word-break:break-all;">Tombol tidak bisa diketuk? Salin link ini ke browser:<br>${link}</p>
</div></body></html>`;
  const text = `Halo, ini link masuk ke Kelas Saya.\n\nBuka link ini untuk menonton kelas kamu di website Cece:\n${link}\n\nLink ini berlaku 1 jam. Tidak merasa minta link ini? Abaikan saja email ini.`;
  return { subject, html, text };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Sent once after a paid order on our order page: the class is ready on the
 * website. It is the buyer's way back if they closed the page after paying,
 * so the button signs them straight in (valid 7 days) and the text says what
 * to do after that.
 */
export type ReadyKind = 'beli' | 'hadiah' | 'pindah';

/** First line, class line and subject for a purchase, a gift, or an old Drive buyer moved to the website. */
function readyWords(kind: ReadyKind, classTitle: string): { subject: string; opening: string; body: string } {
  if (kind === 'hadiah') {
    return {
      subject: `Hadiah dari Cece: ${classTitle}`,
      opening: 'Ini hadiah dari Cece. Terima kasih, ya.',
      body: `${classTitle} sudah bisa ditonton di website Cece, gratis.`,
    };
  }
  if (kind === 'pindah') {
    return {
      subject: `${classTitle} sekarang bisa ditonton di website`,
      opening: 'Kelasmu sekarang ada di website Cece.',
      body: `${classTitle} yang dulu kamu beli sekarang bisa ditonton di website Cece, tanpa Google Drive.`,
    };
  }
  return {
    subject: `${classTitle} sudah siap ditonton`,
    opening: 'Terima kasih, pembayaranmu sudah diterima.',
    body: `${classTitle} sudah bisa ditonton di website Cece.`,
  };
}

export function buildReadyEmail(
  link: string,
  classTitle: string,
  email: string,
  kind: ReadyKind = 'beli',
): { subject: string; html: string; text: string } {
  const words = readyWords(kind, classTitle);
  const to = escapeHtml(email);
  const subject = words.subject;
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#EEF2F6;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">${escapeHtml(words.opening)}</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 24px;">${escapeHtml(words.body)} Ketuk tombol hijau di bawah, kelasnya langsung terbuka. HP ini akan tetap masuk selama 6 bulan.</p>
  <a href="${link}" style="display:block;background:#1A7F37;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">Tonton Kelas Sekarang</a>
  <p style="font-size:18px;line-height:1.5;margin:24px 0 0;">Semua kelas ditonton di website Cece saja. Tidak perlu Google Drive atau aplikasi lain.</p>
  <p style="font-size:16px;line-height:1.5;margin:16px 0 0;color:#3A4E68;">Tombol ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${to}</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">Bingung? Balas email ini, atau chat Cece lewat WhatsApp.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#3A4E68;word-break:break-all;">Tombol tidak bisa diketuk? Salin link ini ke browser:<br>${link}</p>
</div></body></html>`;
  const text = `${words.opening}\n\n${words.body} Buka link ini, kelasnya langsung terbuka:\n${link}\n\nSemua kelas ditonton di website Cece saja. Tidak perlu Google Drive atau aplikasi lain.\n\nLink ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${email}\n\nBingung? Balas email ini, atau chat Cece lewat WhatsApp.`;
  return { subject, html, text };
}

/**
 * Once to every buyer from before the website (22 Dec 2026 on): your classes
 * now play on the website, and a free class for a short story with a photo.
 * Green button: watch. Navy button: the story form (signed in, 7 days).
 * The gift does not depend on praise, and the email says so. Last, the member
 * price of a next class: shown in Kelas Saya, so no code is written here.
 */
export function buildAnnounceEmail(opts: {
  watchLink: string;
  storyLink: string;
  stopLink: string;
  classTitles: string[];
  gift: { title: string; price: string | null } | null;
  memberOffer?: { title: string; normal: string; price: string; percent: number } | null;
  email: string;
}): { subject: string; html: string; text: string } {
  const { watchLink, storyLink, stopLink, classTitles, gift, memberOffer, email } = opts;
  const to = escapeHtml(email);
  const subject = gift
    ? `Kelasmu sekarang di website Cece, plus hadiah ${gift.title}`
    : 'Kelasmu sekarang bisa ditonton di website Cece';
  const kelasLine = 'Kelas yang dulu Kakak beli';
  const list = classTitles.map((t) => `<li style="margin:0 0 6px;">${escapeHtml(t)}</li>`).join('');
  const listText = classTitles.map((t) => `- ${t}`).join('\n');
  const priceNote = gift?.price ? ` (biasanya ${escapeHtml(gift.price)})` : '';
  const giftHtml = gift
    ? `
  <div style="margin:32px 0 0;padding:20px;border:2px solid #13294B;border-radius:12px;background:#ffffff;">
    <p style="font-size:20px;line-height:1.4;font-weight:bold;margin:0 0 10px;">Ada hadiah untuk Kakak</p>
    <p style="font-size:18px;line-height:1.5;margin:0 0 12px;">Sudah pernah masak dari kelas Cece? Kirim satu foto masakan Kakak dan ceritakan hasilnya. Sebagai terima kasih, Cece kasih <strong>${escapeHtml(gift.title)}</strong> gratis${priceNote}.</p>
    <p style="font-size:18px;line-height:1.5;margin:0 0 18px;">Tulis jujur saja. Apa pun isi ceritanya, hadiahnya tetap untuk Kakak.</p>
    <a href="${storyLink}" style="display:block;background:#13294B;color:#ffffff;text-decoration:none;text-align:center;font-size:19px;font-weight:bold;padding:16px 20px;border-radius:12px;">Kirim Cerita &amp; Ambil Hadiah</a>
  </div>`
    : '';
  const memberHtml = memberOffer
    ? `
  <p style="font-size:20px;line-height:1.4;font-weight:bold;margin:32px 0 10px;">Mau belajar kelas lain? Ada harga murid</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 12px;">Karena Kakak sudah punya kelas Cece, ${escapeHtml(memberOffer.title)} jadi <strong>${escapeHtml(memberOffer.price)}</strong>. Hemat ${memberOffer.percent}% dari harga biasa ${escapeHtml(memberOffer.normal)}.</p>
  <p style="font-size:18px;line-height:1.5;margin:0;">Harganya ada di Kelas Saya. Potongannya terpasang sendiri waktu daftar, tidak perlu kode. <a href="${watchLink}" style="color:#13294B;font-weight:bold;">Lihat harga murid</a></p>`
    : '';
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#EEF2F6;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">Halo Kak, ini Cece.</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 12px;">${kelasLine} sekarang bisa ditonton langsung di website Cece. Tidak perlu Google Drive lagi. Videonya sudah Cece rapikan, ada tulisan di layar dan dibagi per bab.</p>
  <ul style="font-size:18px;line-height:1.5;margin:0 0 20px;padding-left:22px;">${list}</ul>
  <a href="${watchLink}" style="display:block;background:#1A7F37;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">Tonton Kelas Saya</a>
  <p style="font-size:16px;line-height:1.5;margin:14px 0 0;color:#3A4E68;">Ketuk sekali, kelasnya langsung terbuka. HP ini tetap masuk selama 6 bulan.</p>${giftHtml}${memberHtml}
  <p style="font-size:16px;line-height:1.5;margin:28px 0 0;color:#3A4E68;">Tombol di email ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${to}</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">Bingung? Balas email ini, atau chat Cece lewat WhatsApp.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#3A4E68;">Tidak mau dapat email dari Cece lagi? <a href="${stopLink}" style="color:#3A4E68;">Berhenti</a></p>
</div></body></html>`;
  const giftText = gift
    ? `\n\nAda hadiah untuk Kakak. Sudah pernah masak dari kelas Cece? Kirim satu foto masakan Kakak dan ceritakan hasilnya. Sebagai terima kasih, Cece kasih ${gift.title} gratis${gift.price ? ` (biasanya ${gift.price})` : ''}. Tulis jujur saja, apa pun isi ceritanya hadiahnya tetap untuk Kakak:\n${storyLink}`
    : '';
  const memberText = memberOffer
    ? `\n\nMau belajar kelas lain? Ada harga murid. Karena Kakak sudah punya kelas Cece, ${memberOffer.title} jadi ${memberOffer.price}. Hemat ${memberOffer.percent}% dari harga biasa ${memberOffer.normal}. Harganya ada di Kelas Saya, potongannya terpasang sendiri waktu daftar, tidak perlu kode:\n${watchLink}`
    : '';
  const text = `Halo Kak, ini Cece.\n\n${kelasLine} sekarang bisa ditonton langsung di website Cece, tanpa Google Drive:\n${listText}\n\nTonton di sini:\n${watchLink}${giftText}${memberText}\n\nLink di email ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${email}\n\nTidak mau dapat email dari Cece lagi? ${stopLink}`;
  return { subject, html, text };
}

/**
 * Once in January 2027 to buyers without the Lapis Legit class: the class for
 * Imlek at the member price. Both prices come from Lynk at send time. The
 * green button signs in and opens the order page with that price applied.
 */
export function buildImlekEmail(opts: {
  offerLink: string;
  stopLink: string;
  classTitle: string;
  /** "62 menit", from the catalogue. */
  duration: string | null;
  normalPrice: string;
  memberPrice: string;
  email: string;
}): { subject: string; html: string; text: string } {
  const { offerLink, stopLink, classTitle, duration, email } = opts;
  // formatRupiah's no-break space is for the page; a plain one is safer in a subject and plain text.
  const normal = opts.normalPrice.replace(/\u00A0/g, ' ');
  const member = opts.memberPrice.replace(/\u00A0/g, ' ');
  const subject = `${classTitle} untuk Imlek, harga murid ${member}`;
  const opening = 'Imlek jatuh tanggal 6 Februari 2027. Mau bikin lapis legit sendiri tahun ini?';
  const teach = 'Cece ajarkan cara memanggangnya selapis demi selapis di';
  const video = `Videonya ${duration ? `${duration}, ` : ''}ditonton di website Cece, dan bisa diulang kapan saja.`;
  const note = 'Harga khusus untuk yang sudah punya kelas Cece. Potongannya terpasang sendiri waktu daftar.';
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#EEF2F6;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">Halo Kak, ini Cece.</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 12px;">${opening}</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 20px;">${teach} <strong>${escapeHtml(classTitle)}</strong>. ${escapeHtml(video)}</p>
  <div style="margin:0 0 20px;padding:20px;border:2px solid #13294B;border-radius:12px;background:#ffffff;">
    <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 4px;">Harga murid ${escapeHtml(member)}</p>
    <p style="font-size:18px;line-height:1.5;margin:0 0 10px;color:#3A4E68;">Harga biasa <s>${escapeHtml(normal)}</s></p>
    <p style="font-size:18px;line-height:1.5;margin:0;">${note}</p>
  </div>
  <a href="${offerLink}" style="display:block;background:#1A7F37;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">Daftar Kelas Ini</a>
  <p style="font-size:16px;line-height:1.5;margin:14px 0 0;color:#3A4E68;">Ketuk sekali, halaman daftarnya langsung terbuka. HP ini tetap masuk selama 6 bulan.</p>
  <p style="font-size:16px;line-height:1.5;margin:28px 0 0;color:#3A4E68;">Tombol ini berlaku 7 hari. Setelah itu, ketuk lagi tombolnya, lalu tulis email ini untuk masuk: ${escapeHtml(email)}</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">Bingung? Balas email ini, atau chat Cece lewat WhatsApp.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#3A4E68;">Tidak mau dapat email dari Cece lagi? <a href="${stopLink}" style="color:#3A4E68;">Berhenti</a></p>
</div></body></html>`;
  const text = `Halo Kak, ini Cece.\n\n${opening}\n\n${teach} ${classTitle}. ${video}\n\nHarga murid: ${member}\nHarga biasa: ${normal}\n${note}\n\nDaftar kelas ini di sini:\n${offerLink}\n\nLink ini berlaku 7 hari. Setelah itu, buka lagi link ini, lalu tulis email ini untuk masuk: ${email}\n\nBingung? Balas email ini, atau chat Cece lewat WhatsApp.\n\nTidak mau dapat email dari Cece lagi? ${stopLink}`;
  return { subject, html, text };
}
