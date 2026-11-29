import { NextResponse } from 'next/server';
import { getUnits } from '@/lib/crm';

export const dynamic = 'force-dynamic';
/** GET /api/units?status=available&bedrooms=1&level=3&maxPrice=600000 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  let units = await getUnits();
  const status = q.get('status'), beds = q.get('bedrooms'), level = q.get('level'), max = q.get('maxPrice');
  if (status) units = units.filter(u => u.status === status);
  if (beds) units = units.filter(u => u.bedrooms === +beds);
  if (level) units = units.filter(u => u.level === +level);
  if (max) units = units.filter(u => u.price <= +max);
  return NextResponse.json({ count: units.length, units });
}
