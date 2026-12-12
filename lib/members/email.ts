/**
 * The sign-in email for "Kelas Saya": one sentence, one big button. Built for
 * buyers over 40 reading on a phone: large type, the button text says what
 * happens, and the plain link sits underneath for mail apps that hide buttons.
 */
export function buildLoginEmail(link: string): { subject: string; html: string; text: string } {
  const subject = 'Link masuk ke Kelas Saya – Cece Lina Chang';
  const html = `<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#F5F6F4;">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#221A17;">
  <p style="font-size:22px;line-height:1.4;font-weight:bold;margin:0 0 12px;">Halo, ini link masuk ke Kelas Saya.</p>
  <p style="font-size:18px;line-height:1.5;margin:0 0 24px;">Ketuk tombol merah di bawah. Kelas kamu langsung terbuka di website Cece, dan HP ini akan tetap masuk selama 6 bulan.</p>
  <a href="${link}" style="display:block;background:#C8231B;color:#ffffff;text-decoration:none;text-align:center;font-size:20px;font-weight:bold;padding:18px 20px;border-radius:12px;">Masuk ke Kelas Saya</a>
  <p style="font-size:16px;line-height:1.5;margin:24px 0 0;color:#56626A;">Link ini berlaku 1 jam. Kalau sudah lewat, minta link baru di cecelinachang.com/belajar.</p>
  <p style="font-size:16px;line-height:1.5;margin:12px 0 0;color:#56626A;">Tidak merasa minta link ini? Abaikan saja email ini.</p>
  <p style="font-size:14px;line-height:1.5;margin:24px 0 0;color:#56626A;word-break:break-all;">Tombol tidak bisa diketuk? Salin link ini ke browser:<br>${link}</p>
</div></body></html>`;
  const text = `Halo, ini link masuk ke Kelas Saya.\n\nBuka link ini untuk menonton kelas kamu di website Cece:\n${link}\n\nLink ini berlaku 1 jam. Tidak merasa minta link ini? Abaikan saja email ini.`;
  return { subject, html, text };
}
