import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getUnits, submitLead, type Lead } from '@/lib/crm';

export const dynamic = 'force-dynamic';
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined);

/** POST /api/leads — reservation and enquiry requests, validated, then sent to the CRM. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'invalid JSON' }, { status: 400 }); }
  const name = clip(body.name, 120), phone = clip(body.phone, 32), email = clip(body.email, 160);
  if (!name || !phone || !/^[+\d][\d\s-]{6,}$/.test(phone)) return NextResponse.json({ error: 'name and a valid phone are required' }, { status: 422 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'invalid email' }, { status: 422 });
  const unitId = clip(body.unitId, 16);
  if (unitId) { const u = (await getUnits()).find(x => x.id === unitId); if (!u) return NextResponse.json({ error: 'unknown unit' }, { status: 422 }); if (u.status === 'sold') return NextResponse.json({ error: 'unit is sold' }, { status: 409 }); }
  const lead: Lead = { id: randomUUID(), createdAt: new Date().toISOString(), type: body.type === 'reservation' ? 'reservation' : 'enquiry', unitId: unitId || undefined, name, phone, email, message: clip(body.message, 2000), contact: clip(body.contact, 16), lang: clip(body.lang, 4), source: clip(body.source, 32) };
  try { const r = await submitLead(lead); return NextResponse.json({ ok: true, id: lead.id, delivered: r.delivered }, { status: 201 }); }
  catch { return NextResponse.json({ error: 'CRM unavailable' }, { status: 502 }); }
}
