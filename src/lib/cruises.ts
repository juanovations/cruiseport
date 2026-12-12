import { Profile, supabase } from './supabase';
import { isCruise } from './theme';

/** Public singles other than me, minus anyone I blocked or uncruised. */
export async function loadSingles(me: string) {
  const [p, b] = await Promise.all([
    supabase.from('profiles').select('*').eq('is_public', true).neq('id', me).limit(500),
    supabase.from('blocks').select('blocked').eq('blocker', me),
  ]);
  const blocked = new Set((b.data ?? []).map((x: { blocked: string }) => x.blocked));
  return ((p.data as Profile[]) ?? []).filter((x) => !blocked.has(x.id));
}

/** Send a woman + man couple out for everyone to vote on (Create Cruises / Dancing Cruises). */
export async function sendCruise(me: string, woman: Profile, man: Profile) {
  if (woman.gender !== 'w' || man.gender !== 'm') throw new Error('A cruise is always one woman and one man.');
  const { error } = await supabase.from('suggestions').insert({ by_user: me, man: man.id, woman: woman.id, to_all: true });
  if (error) throw error;
}

export type TopCruise = { partner: Profile; yes: number; total: number };

/** My couples the crowd cruised (3+ votes, 60%+ Cruise em), best first, without people I blocked. */
export async function loadTopCruises(me: string): Promise<TopCruise[]> {
  const [t, b] = await Promise.all([
    supabase.rpc('couple_tallies'),
    supabase.from('blocks').select('blocked').eq('blocker', me),
  ]);
  const blocked = new Set((b.data ?? []).map((x: { blocked: string }) => x.blocked));
  const rows = ((t.data ?? []) as { man: string; woman: string; yes: number; total: number }[])
    .map((x) => ({ partnerId: x.man === me ? x.woman : x.woman === me ? x.man : null, yes: Number(x.yes), total: Number(x.total) }))
    .filter((x): x is { partnerId: string; yes: number; total: number } => !!x.partnerId && !blocked.has(x.partnerId) && isCruise(x.yes, x.total));
  if (!rows.length) return [];
  const { data } = await supabase.from('profiles').select('*').in('id', rows.map((r) => r.partnerId));
  const byId = new Map(((data as Profile[]) ?? []).map((p) => [p.id, p]));
  return rows
    .filter((r) => byId.has(r.partnerId))
    .map((r) => ({ partner: byId.get(r.partnerId)!, yes: r.yes, total: r.total }))
    .sort((a, b) => b.yes / b.total - a.yes / a.total || b.total - a.total);
}
