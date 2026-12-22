import { NextRequest, NextResponse } from 'next/server';
import { stopAnnounce } from '@/lib/members/announce';
import { openToken } from '@/lib/members/token';

/**
 * The "Berhenti" link at the foot of Cece's announcement email. GET shows one
 * button (so a mail scanner opening the link changes nothing); POST, and the
 * one-click unsubscribe of mail apps (List-Unsubscribe), records the stop.
 */
function page(body: string, status = 200): NextResponse {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Email dari Cece</title></head>
<body style="margin:0;background:#EEF2F6;font-family:Arial,Helvetica,sans-serif;color:#13294B;">
<div style="max-width:520px;margin:0 auto;padding:40px 20px;font-size:19px;line-height:1.5;">${body}</div></body></html>`;
  return new NextResponse(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

const BROKEN = page(
  '<p>Link ini sudah tidak berlaku. Kalau mau berhenti dapat email, balas saja email dari Cece dengan kata STOP.</p>',
  400,
);

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') ?? '';
  if (!(await openToken(t, 'stop', process.env.MEMBER_SESSION_SECRET))) return BROKEN;
  return page(`<p style="font-size:22px;font-weight:bold;">Berhenti dapat email dari Cece?</p>
<p>Kelas yang sudah kamu punya tetap bisa ditonton di cecelinachang.com/belajar.</p>
<form method="post"><input type="hidden" name="t" value="${t}">
<button type="submit" style="width:100%;background:#13294B;color:#fff;border:0;border-radius:12px;padding:18px;font-size:19px;font-weight:bold;">Ya, berhenti</button></form>`);
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const t = (form?.get('t') as string | null) ?? req.nextUrl.searchParams.get('t');
  const email = await openToken(t, 'stop', process.env.MEMBER_SESSION_SECRET);
  if (!email) return BROKEN;
  try {
    await stopAnnounce(email);
  } catch (err) {
    console.error('Stop failed:', err instanceof Error ? err.message : err);
    return page('<p>Belum berhasil. Coba sekali lagi, atau balas email Cece dengan kata STOP.</p>', 503);
  }
  return page(
    '<p style="font-size:22px;font-weight:bold;">Sudah, Cece tidak akan kirim email ini lagi.</p><p>Kelasmu tetap bisa ditonton di cecelinachang.com/belajar.</p>',
  );
}
