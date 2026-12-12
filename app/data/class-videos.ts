/**
 * The Mux videos of each class, in watching order. A class with no entry here
 * still appears in "Kelas Saya", with a note and a Google Drive button, until
 * its video is uploaded.
 *
 * Playback IDs are not secret: every asset uses the signed playback policy,
 * so an ID plays nothing without a token the site makes for a signed-in buyer
 * (lib/members/mux.ts).
 *
 * To add a class: upload it in Mux (playback policy Signed, quality Plus),
 * copy the asset's Playback ID, and add it below.
 */
export interface VideoChapter {
  /** Seconds from the start of the video. */
  startTime: number;
  title: string;
}

export interface ClassVideo {
  /** Shown above the player when a class has more than one part, e.g. "Bagian 1: Bumbu". */
  title: string;
  playbackId: string;
  /** Width / height as Mux reports it, e.g. "9 / 16" for a video filmed upright. Default "16 / 9". */
  aspectRatio?: string;
  /** Chapter marks on the player's timeline ("Langkah 1 · …"), from the edit's chapters.json. */
  chapters?: VideoChapter[];
  /**
   * Key of the Indonesian captions in app/data/captions (made from the edit's
   * captions.id.vtt by scripts/captions-to-ts.py). The class page hands them
   * only to a signed-in buyer; they are never a public file.
   */
  captions?: string;
}

export const classVideos: Record<string, ClassVideo[]> = {
  // 'bakso-sapi-premium': [{ title: 'Kelas Bakso Sapi Premium', playbackId: '…' }],
  'lapis-legit': [
    {
      title: "Kelas Lapis Legit 3 Generasi",
      playbackId: 'npY0057l9buDMJqmSgnJHfjDTRKP3gWWHugh5vQFnCoU',
      captions: 'lapis-legit',
      chapters: [
        { startTime: 0.0, title: "Pembuka & bahan-bahan" },
        { startTime: 31.0, title: "Cerita lapis legit 3 generasi & bahan" },
        { startTime: 214.17, title: "Langkah 1 · Panaskan oven" },
        { startTime: 257.63, title: "Langkah 2 · Kocok kuning telur & gula halus" },
        { startTime: 413.03, title: "Langkah 3 · Kocok butter & susu kental manis" },
        { startTime: 500.1, title: "Langkah 4 · Masukkan tepung & susu bubuk" },
        { startTime: 618.4, title: "Langkah 5 · Kocok putih telur (boleh dilewati)" },
        { startTime: 677.0, title: "Langkah 6 · Campur adonan" },
        { startTime: 944.47, title: "Langkah 7 · Siapkan loyang & prune" },
        { startTime: 1089.87, title: "Langkah 8 · Timbang adonan & atur suhu oven" },
        { startTime: 1230.73, title: "Langkah 9 · Layer pertama" },
        { startTime: 1407.93, title: "Langkah 10 · Layer kedua dan seterusnya" },
        { startTime: 1782.43, title: "Langkah 11 · Layer terakhir & olesi butter" },
        { startTime: 1965.13, title: "Langkah 12 · Balik semalam, lalu potong" },
      ],
    },
  ],
  'fu-kian': [
    {
      title: "Kelas Fu Kian",
      playbackId: 'ZOLTF4EpJgDPjCG2hoHdR00P7YjFgCqlrsHvuq9hCp5w',
      captions: 'fu-kian',
      chapters: [
        { startTime: 0.0, title: "Pembuka" },
        { startTime: 64.93, title: "Bahan-bahan" },
        { startTime: 88.4, title: "Langkah 1 · Menggiling ikan, bawang & es batu" },
        { startTime: 190.67, title: "Langkah 2 · Garam, putih telur & bumbu" },
        { startTime: 328.43, title: "Langkah 3 · Sagu & cek tekstur adonan" },
        { startTime: 447.27, title: "Langkah 4 · Mengisi piping bag" },
        { startTime: 588.8, title: "Langkah 5 · Menyemprot adonan di kulit tahu" },
        { startTime: 698.63, title: "Langkah 6 · Menggulung & merekatkan" },
        { startTime: 976.47, title: "Langkah 7 · Menggunting miring" },
        { startTime: 1064.87, title: "Langkah 8 · Menggoreng dengan square pan" },
        { startTime: 1309.47, title: "Langkah 9 · Menggoreng di wajan biasa" },
        { startTime: 1481.4, title: "Hasil akhir · Penyajian & penyimpanan" },
      ],
    },
  ],
  'ogura-softcake': [
    {
      title: "Kelas Ogura Softcake (3 Varian)",
      playbackId: '01QfnAiaekKzLKAXRv4G01SKBRv01iOwpbJLOweR6KKCYE',
      captions: 'ogura-softcake',
      chapters: [
        { startTime: 0.0, title: "Pembuka" },
        { startTime: 66.0, title: "Langkah 1 · Bahan-bahan" },
        { startTime: 221.0, title: "Langkah 2 · Kocok meringue" },
        { startTime: 342.0, title: "Langkah 3 · Adonan kuning telur" },
        { startTime: 397.0, title: "Langkah 4 · Saring adonan & durian" },
        { startTime: 533.0, title: "Langkah 5 · Campur meringue ke adonan" },
        { startTime: 626.0, title: "Langkah 6 · Siapkan oven" },
        { startTime: 665.0, title: "Langkah 7 · Tuang ke loyang" },
        { startTime: 787.0, title: "Langkah 8 · Panggang au bain marie" },
        { startTime: 842.0, title: "Langkah 9 · 10 menit terakhir di rak atas" },
        { startTime: 970.0, title: "Langkah 10 · Keluarkan dari loyang" },
        { startTime: 1125.0, title: "Penutup" },
      ],
    },
  ],
  'bakso-sapi-premium': [
    {
      title: "Kelas Bakso Sapi Premium",
      playbackId: '01czPQjYDpX8yFbbKBV01JXwg00IlAaSkC801GRCcft2u6o',
      captions: 'bakso-sapi-premium',
      chapters: [
        { startTime: 0.0, title: "Pembuka" },
        { startTime: 47.42, title: "Bahan-bahan" },
        { startTime: 71.45, title: "Langkah 1 · Memotong & membekukan daging" },
        { startTime: 257.92, title: "Langkah 2 · Bahan A: daging & bawang putih" },
        { startTime: 406.99, title: "Langkah 3 · Bahan B: garam, es & bumbu" },
        { startTime: 510.68, title: "Langkah 4 · Bahan C: putih telur & tepung" },
        { startTime: 837.71, title: "Langkah 5 · Memukul & membagi adonan" },
        { startTime: 902.36, title: "Langkah 6 · Bakso urat: campur, cetak, rebus" },
        { startTime: 1230.6, title: "Langkah 7 · Mencetak bakso halus" },
        { startTime: 1439.52, title: "Langkah 8 · Mengisi bakso tahu" },
        { startTime: 1724.85, title: "Langkah 9 · Meniriskan & mengukus" },
        { startTime: 1841.13, title: "Hasil akhir: Bakso halus, urat & tahu" },
      ],
    },
  ],
  'go-hiong-roll': [
    {
      title: "Kelas Go Hiong Roll (Rolade Daging)",
      playbackId: 'MHx01r6TfMbkBunuiqczCNDtHNUG2qWR4h4Uw8U02Da5A',
      captions: 'go-hiong-roll',
      chapters: [
        { startTime: 0.0, title: "Pembukaan" },
        { startTime: 56.43, title: "Bahan-bahan" },
        { startTime: 85.43, title: "Langkah 1 · Mengenal bahan-bahan" },
        { startTime: 257.7, title: "Langkah 2 · Daging, udang & telur" },
        { startTime: 315.83, title: "Langkah 3 · Bumbu & sayuran" },
        { startTime: 407.37, title: "Langkah 4 · Tepung-tepungan" },
        { startTime: 564.5, title: "Langkah 5 · Air dingin & cek rasa" },
        { startTime: 653.33, title: "Langkah 6 · Menimbang & menggulung" },
        { startTime: 840.8, title: "Langkah 7 · Mengukus" },
        { startTime: 936.53, title: "Langkah 8 · Mendinginkan, menyimpan & menggoreng" },
        { startTime: 972.23, title: "Hasil akhir" },
      ],
    },
  ],
  'meat-pie': [
    {
      title: "Kelas Meat Pie",
      playbackId: 'idU5aY75fe5zW1PUQ02WtXTbq01Pr02jq8ZukyqjXXklWs',
      captions: 'meat-pie',
      chapters: [
        { startTime: 0.0, title: "Pembuka" },
        { startTime: 146.07, title: "Bahan-bahan" },
        { startTime: 169.53, title: "Langkah 1 · Bahan A: kuning telur & air hangat" },
        { startTime: 253.9, title: "Langkah 2 · Bahan B: tepung, garam & butter" },
        { startTime: 332.6, title: "Langkah 3 · Menguleni sampai kalis" },
        { startTime: 447.8, title: "Langkah 4 · Rounding & proofing 35 menit" },
        { startTime: 505.5, title: "Langkah 5 · Membuat isian daging" },
        { startTime: 634.2, title: "Langkah 6 · Membentuk isian segitiga" },
        { startTime: 854.77, title: "Langkah 7 · Memasak saus olesan" },
        { startTime: 1077.5, title: "Langkah 8 · Membagi & menggilas adonan" },
        { startTime: 1359.63, title: "Langkah 9 · Mengisi & membentuk meat pie" },
        { startTime: 1811.1, title: "Langkah 10 · Olesan telur, keju & oven" },
        { startTime: 1978.93, title: "Hasil akhir · Mengangkat, parsley & penyajian" },
      ],
    },
  ],
  'otak-otak': [
    {
      title: "Kelas Otak-Otak",
      playbackId: 'o00Y1wMiCebOuCHWNsOa98t7JjdPdBIo02stISNbEctXw',
      captions: 'otak-otak',
      chapters: [
        { startTime: 0.0, title: "Pembukaan" },
        { startTime: 35.23, title: "Bahan-bahan" },
        { startTime: 114.37, title: "Langkah 1 · Menggiling ikan & bumbu" },
        { startTime: 248.67, title: "Langkah 2 · Mencampur tepung" },
        { startTime: 328.67, title: "Langkah 3 · Mencetak panjang & merebus" },
        { startTime: 406.53, title: "Langkah 4 · Mencetak bulat dengan sendok" },
        { startTime: 452.8, title: "Langkah 5 · Hasil rebusan & otak-otak sate" },
        { startTime: 553.63, title: "Langkah 6 · Membuat saus cocolan" },
        { startTime: 603.93, title: "Langkah 7 · Menggoreng" },
        { startTime: 824.03, title: "Hasil akhir · Banyak ikan atau banyak sagu" },
      ],
    },
  ],
  'mocha-pandan-sponge': [
    {
      title: "Kelas Mocha & Pandan Sponge Cake",
      playbackId: 'rxDiVQpfa9gryX9wRn8xfBJcEFTlvYU7aV4vOlLZyrg',
      captions: 'mocha-pandan-sponge',
      chapters: [
        { startTime: 0.0, title: "Pembuka" },
        { startTime: 184.63, title: "Bahan-bahan" },
        { startTime: 219.83, title: "Langkah 1 · Adonan dasar: Mengocok telur, gula & SP" },
        { startTime: 642.73, title: "Langkah 2 · Adonan dasar: Tepung, susu bubuk & margarin leleh" },
        { startTime: 897.67, title: "Langkah 3 · Bolu Pandan: Membagi adonan & membuat adonan pandan" },
        { startTime: 1162.87, title: "Langkah 4 · Mocha Cake: Membuat adonan mocha" },
        { startTime: 1299.97, title: "Langkah 5 · Memanggang kedua bolu" },
        { startTime: 1366.6, title: "Langkah 6 · Mengeluarkan & membalik bolu" },
        { startTime: 1630.53, title: "Langkah 7 · Mocha Cake: Butter cream mocha" },
        { startTime: 1799.5, title: "Langkah 8 · Bolu Pandan: Butter cream vanila" },
        { startTime: 1958.77, title: "Langkah 9 · Bolu Pandan: Memotong & menghias bolu pandan" },
        { startTime: 2342.23, title: "Langkah 10 · Mocha Cake: Memotong & menghias mocha cake" },
        { startTime: 2703.9, title: "Hasil akhir: Mocha Cake & Bolu Pandan Jadul" },
      ],
    },
  ],
};

/** Preview only: one public Mux demo video stands in for every class, with no token. */
export const MOCK_PLAYBACK_ID = 'EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs';
