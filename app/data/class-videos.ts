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
export interface ClassVideo {
  /** Shown above the player when a class has more than one part, e.g. "Bagian 1: Bumbu". */
  title: string;
  playbackId: string;
  /** Width / height as Mux reports it, e.g. "9 / 16" for a video filmed upright. Default "16 / 9". */
  aspectRatio?: string;
}

export const classVideos: Record<string, ClassVideo[]> = {
  // 'bakso-sapi-premium': [{ title: 'Kelas Bakso Sapi Premium', playbackId: '…' }],
};

/** Preview only: one public Mux demo video stands in for every class, with no token. */
export const MOCK_PLAYBACK_ID = 'EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs';
