import type { Metadata } from 'next';
import { pageSocialMetadata } from '@/lib/seo';
import { CONTACT_EMAIL } from '@/lib/links';
import { STORE } from '@/lib/localStore';

const TITLE = 'Kebijakan Privasi | Cece Lina Chang';
const DESCRIPTION =
  'Informasi tentang data dan cookie yang dipakai di cecelinachang.com.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: '/kebijakan-privasi',
  },
  ...pageSocialMetadata(TITLE, DESCRIPTION, '/kebijakan-privasi'),
};

export default function KebijakanPrivasiPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-24">
      <h1 className="text-3xl sm:text-4xl font-extrabold text-ink mb-2">Kebijakan Privasi</h1>
      <p className="text-sm text-ink mb-10">Terakhir diperbarui: Desember 2026</p>

      <div className="space-y-8 text-ink leading-relaxed">
        <section>
          <h2 className="text-xl font-extrabold mb-2">Siapa kami</h2>
          <p>
            Website ini dikelola oleh {STORE.brand} / {STORE.name}, {STORE.addressLine}. WhatsApp{' '}
            {STORE.phoneDisplay}, email{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="link">{CONTACT_EMAIL}</a>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Data apa yang kami simpan</h2>
          <p>
            Saat kamu mengisi form pendaftaran kelas, form kontak, atau chat dengan admin lewat WhatsApp,
            kami menyimpan nama, nomor WhatsApp, email, dan pesan yang kamu kirim. Data ini dipakai untuk
            menghubungimu balik soal kelas, pesanan, atau pertanyaanmu. Data ini tidak dijual, dan hanya
            dibagikan sejauh yang dijelaskan di halaman ini: pembayaran lewat Lynk, email untuk masuk ke
            kelas, dan pengukuran iklan.
          </p>
          <p className="mt-3">
            Untuk pengukuran iklan: waktu kamu menekan tombol daftar, email dan nomor WhatsApp-mu diubah dulu
            jadi kode acak di browser kamu (SHA-256), lalu kode itu saja yang dikirim ke TikTok dan Meta.
            Gunanya supaya mereka bisa mencocokkan pendaftaranmu dengan iklan yang kamu lihat, jadi iklan
            kami lebih tepat sasaran. Email dan nomor aslinya nggak pernah kami kirim ke mereka.
          </p>
          <p className="mt-3">
            Kunjungan halaman dan tombol yang ditekan (misalnya tombol bayar) juga dikirim dari server kami
            ke Meta, bersama alamat IP, jenis browser, dan kode klik iklan. Pengiriman ini tetap berjalan
            walaupun Meta Pixel di browser kamu diblokir. Kalau kamu keberatan, kabari kami lewat WhatsApp
            atau email.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Pembayaran kelas</h2>
          <p>
            Diproses oleh Lynk (lynk.id). Nama, email, nomor WhatsApp, dan alamat Gmail yang kamu isi di
            sana diterima Lynk dan kami; email dipakai untuk membuka kelasmu di Kelas Saya
            (dan, untuk pembeli lama, folder kelas di Google Drive). Data
            pembelian (nilai pembelian dan kode klik iklan) dikirim ke Meta untuk mengukur iklan.
          </p>
          <p className="mt-3">
            Kalau pesananmu di website ini belum dibayar, kami bisa mengirim pengingat lewat email dan satu
            pesan lewat WhatsApp. Untuk itu nomor WhatsApp-mu disimpan paling lama sekitar 4 hari di website,
            dan pesannya dikirim lewat layanan WhatsApp Business milik Meta. Tidak mau dikirimi lagi? Balas
            &quot;stop&quot; ke pesan itu.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Cookie yang kami pakai</h2>
          <ul className="space-y-3 list-disc pl-5">
            <li>
              <strong className="text-ink">Cookie wajib.</strong> Dipakai untuk fitur login admin
              website. Tanpa ini beberapa fitur nggak akan jalan.
            </li>
            <li>
              <strong className="text-ink">Cookie analitik &amp; iklan (TikTok Pixel, Meta Pixel).</strong>{' '}
              Membantu kami memahami halaman mana yang kamu kunjungi, dan menampilkan iklan kelas/produk
              yang lebih relevan buat kamu di TikTok dan Instagram/Facebook. Pixel ini juga menerima
              versi ter-acak (hashed) dari email dan nomor WhatsApp saat kamu daftar, seperti dijelaskan
              di atas. Cookie ini diatur oleh TikTok dan Meta sesuai kebijakan privasi masing-masing.
            </li>
            <li>
              <strong className="text-ink">Cookie analitik (Microsoft Clarity).</strong> Merekam cara
              halaman dipakai (bagian yang dilihat, digeser, dan diketuk) supaya website ini bisa kami
              perbaiki. Isi kolom formulir seperti nama, email, dan nomor WhatsApp disamarkan dan tidak
              ikut terekam. Data ini diolah oleh Microsoft sesuai kebijakan privasinya.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Kontrol kamu</h2>
          <p>
            Kamu bisa menghapus atau memblokir cookie kapan saja lewat pengaturan browser. Ini bisa
            membuat beberapa bagian website (misalnya rekomendasi iklan yang relevan) jadi kurang akurat,
            tapi nggak menghalangi kamu untuk melihat kelas atau produk di sini.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Hak kamu</h2>
          <p>
            Kamu bisa minta salinan, perbaikan, atau penghapusan datamu lewat WhatsApp atau email.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-extrabold mb-2">Pertanyaan?</h2>
          <p>
            Kalau ada pertanyaan soal data atau privasi, hubungi kami lewat halaman{' '}
            <a href="/kontak" className="link">Kontak</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
