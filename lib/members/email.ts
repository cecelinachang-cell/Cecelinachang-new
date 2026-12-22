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
  <p style="font-size:18px;line-height:1.5;margin:0 0 24px;">Ketuk tombol merah di bawah. Kelas kamu langsung terbuka di website Cece, dan HP ini akan tetap masuk selama 6 bulan.</p>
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
  <p style="font-size:16px;line-height:1.5;margin:24px 0 0;color:#3A4E68;">Tombol ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${to}</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#3A4E68;">Bingung? Balas email ini, atau chat Cece lewat WhatsApp.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#3A4E68;word-break:break-all;">Tombol tidak bisa diketuk? Salin link ini ke browser:<br>${link}</p>
</div></body></html>`;
  const text = `${words.opening}\n\n${words.body} Buka link ini, kelasnya langsung terbuka:\n${link}\n\nLink ini berlaku 7 hari. Setelah itu, buka cecelinachang.com/belajar lalu tulis email ini: ${email}\n\nBingung? Balas email ini, atau chat Cece lewat WhatsApp.`;
  return { subject, html, text };
}
