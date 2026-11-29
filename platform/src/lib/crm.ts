import { promises as fs } from 'fs';
import path from 'path';
import { tower } from '@/projects/residential-tower';
import type { Unit } from '@/engine/types';

/**
 * CRM adapter. Configure with environment variables:
 *   CRM_UNITS_URL     GET → { units: Partial<Unit>[] } (id, status, price) — live inventory
 *   CRM_WEBHOOK_URL   POST ← lead JSON (reservations, enquiries)
 *   CRM_API_TOKEN     sent as "Authorization: Bearer …" to both
 * Without them the platform serves the sample inventory and stores leads in data/leads.jsonl.
 */
export interface Lead { id: string; createdAt: string; type: 'reservation' | 'enquiry'; unitId?: string; name: string; phone: string; email?: string; message?: string; contact?: string; lang?: string; source?: string }
const auth = (): Record<string, string> => (process.env.CRM_API_TOKEN ? { authorization: `Bearer ${process.env.CRM_API_TOKEN}` } : {});

export async function getUnits(): Promise<Unit[]> {
  const base = tower.units;
  if (!process.env.CRM_UNITS_URL) return base;
  try {
    const r = await fetch(process.env.CRM_UNITS_URL, { headers: auth(), cache: 'no-store' });
    if (!r.ok) return base;
    const live: Partial<Unit>[] = (await r.json()).units || [];
    const m = new Map(live.map(u => [u.id, u]));
    return base.map(u => { const l = m.get(u.id); return l ? { ...u, status: l.status ?? u.status, price: l.price ?? u.price } : u; });
  } catch { return base; }
}

export async function submitLead(lead: Lead): Promise<{ delivered: 'crm' | 'local' }> {
  if (process.env.CRM_WEBHOOK_URL) {
    const r = await fetch(process.env.CRM_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json', ...auth() }, body: JSON.stringify({ project: tower.id, ...lead }) });
    if (!r.ok) throw new Error(`CRM responded ${r.status}`);
    return { delivered: 'crm' };
  }
  // serverless hosts (Vercel) only allow writes to /tmp, which is temporary — set CRM_WEBHOOK_URL in production
  const dir = process.env.VERCEL ? '/tmp' : path.join(process.cwd(), 'data');
  if (process.env.VERCEL) console.log('[lead]', JSON.stringify(lead));   // visible in the Vercel logs
  await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(path.join(dir, 'leads.jsonl'), JSON.stringify(lead) + '\n');
  return { delivered: 'local' };
}
