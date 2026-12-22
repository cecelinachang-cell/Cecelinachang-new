import { POLICIES } from '@/lib/policies';

export type FaqCategory = 'general' | 'shipping' | 'course' | 'refund';

export interface FaqItem {
  q: string;
  a: string;
  category: FaqCategory;
}

export const faqs: FaqItem[] = [
  {
    q: 'Bagaimana cara membeli alat masak?',
    a: 'Ada dua cara. Di halaman alat, tekan "Pesan lewat WhatsApp" supaya dibantu tim toko Cece, tanpa perlu membuat akun, atau tekan "Beli di Shopee" untuk membeli sendiri di toko Shopee resmi kami.',
    category: 'general',
  },
  {
    q: 'Apakah pengiriman aman ke luar kota?',
    a: 'Tentu saja. Kami menggunakan bubble wrap tebal dan kardus khusus untuk memastikan loyang dan alat masak lainnya sampai dengan aman tanpa penyok.',
    category: 'shipping',
  },
  {
    q: 'Bagaimana cara ikut kelas online?',
    a: 'Pilih kelas di menu Kelas, ketuk "Bayar Sekarang", lalu bayar lewat transfer bank (virtual account), QRIS, atau e-wallet. Setelah bayar, kelasnya langsung bisa ditonton di website ini, di menu Kelas Saya.',
    category: 'course',
  },
  {
    q: 'Di mana saya bisa mendapat resepnya?',
    a: 'Resep yang saya ajarkan ada di dalam kelas, lengkap dengan video. Website ini tidak punya katalog resep terpisah. Pilih kelasnya di menu Kelas.',
    category: 'general',
  },
  {
    q: 'Apakah kelas ini cocok untuk pemula yang belum pernah baking?',
    a: 'Sangat cocok! Semua materi dijelaskan dari nol, mulai dari pengenalan alat dan bahan hingga teknik dasar.',
    category: 'course',
  },
  {
    q: 'Bagaimana cara mengakses video kelasnya?',
    a: 'Setelah bayar, kelasnya masuk ke Kelas Saya di website ini, dan kamu dapat email berisi tombol untuk langsung masuk. Mau nonton lagi? Ketuk Kelas Saya, tulis email yang kamu pakai waktu bayar. Bisa di HP atau laptop, kapan saja, tanpa aplikasi lain.',
    category: 'course',
  },
  {
    q: 'Apakah ada batas waktu untuk menonton video?',
    a: 'Tidak ada. Akses video berlaku seumur hidup. Kamu bisa menonton ulang berkali-kali.',
    category: 'course',
  },
  {
    q: 'Kalau ada yang bingung, apakah bisa bertanya?',
    a: 'Bisa. Kamu bisa tanya jawab langsung dengan Cece Lina Chang lewat WhatsApp.',
    category: 'course',
  },
  {
    q: 'Apakah bisa mengembalikan produk yang sudah dibeli?',
    a: POLICIES.PRODUCT_RETURN,
    category: 'refund',
  },
  {
    q: 'Berapa lama garansi alat masaknya?',
    a: POLICIES.PRODUCT_WARRANTY,
    category: 'shipping',
  },
  {
    q: 'Apakah uang kelas online bisa dikembalikan?',
    a: POLICIES.COURSE_REFUND,
    category: 'refund',
  },
  {
    q: 'Metode pembayaran apa saja yang tersedia?',
    a: 'Kelas online: transfer bank (virtual account), QRIS, atau e-wallet. Alat masak: transfer bank lewat WhatsApp admin, atau metode apa pun di Shopee.',
    category: 'general',
  },
];
