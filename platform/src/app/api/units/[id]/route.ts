import { NextResponse } from 'next/server';
import { getUnits } from '@/lib/crm';

export const dynamic = 'force-dynamic';
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = (await getUnits()).find(x => x.id === id.toUpperCase());
  return u ? NextResponse.json(u) : NextResponse.json({ error: 'not found' }, { status: 404 });
}
