import { NextRequest } from 'next/server';
import { orderClass } from '@/lib/members/unpaidWa';
import { isBuyerListConfigured } from '@/lib/members/buyers';
import { isOrderId } from '@/lib/ownCheckout';
import { resumeOrder } from '@/lib/resumeOrder';

/**
 * GET /pesanan/<order id>: the "Lihat pesanan" button in the WhatsApp reminder.
 * A WhatsApp button's address can only vary at its end, so the class is looked
 * up here. An unknown order goes to the home page.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ order: string }> }) {
  const { order } = await params;
  let slug = '';
  if (isOrderId(order) && isBuyerListConfigured()) {
    slug = (await orderClass(order).catch(() => null)) ?? '';
  }
  return resumeOrder(req, slug, order, 'whatsapp', 2);
}
