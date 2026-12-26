import { NextRequest } from 'next/server';
import { resumeOrder } from '@/lib/resumeOrder';

/** GET /api/checkout/lanjut?kelas=…&pesanan=…: the "Lanjut Bayar" button in the unpaid-order email. */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  return resumeOrder(req, q.get('kelas') ?? '', q.get('pesanan'), 'email', q.get('ke') === '2' ? 2 : 1);
}
