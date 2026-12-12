import { createAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Swatch, Logo } from '../../components/ui';
import { DancePreview } from '../onboard/video';
import { useSession } from '../../lib/session';
import { mediaUrl, Profile, supabase } from '../../lib/supabase';
import { C, isCruise } from '../../lib/theme';

type Pair = { m: Profile; w: Profile; key: string; by?: string };
type Tally = { yes: number; total: number };

const fits = (a: Profile, b: Profile) => b.age >= a.min_age && b.age <= a.max_age;

/** Wireframe 21: the main game. Vote Heartbreak (left) or Happiness (right) on a woman + man couple. */
export default function Game() {
  const { session, profile } = useSession();
  const me = session?.user.id;
  const [people, setPeople] = useState<Profile[]>([]);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [tallies, setTallies] = useState<Record<string, Tally>>({});
  const [suggested, setSuggested] = useState<Record<string, string>>({});
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const pos = useRef(new Animated.ValueXY()).current;

  const load = useCallback(async () => {
    if (!me) return;
    const [p, v, t, sg, b] = await Promise.all([
      supabase.from('profiles').select('*').eq('is_public', true).limit(500),
      supabase.from('votes').select('man,woman').eq('voter', me),
      supabase.rpc('couple_tallies'),
      supabase.from('suggestions').select('man,woman,by_user').order('created_at', { ascending: false }).limit(200),
      supabase.from('blocks').select('blocked').eq('blocker', me),
    ]);
    setPeople((p.data as Profile[]) ?? []);
    setMine(new Set((v.data ?? []).map((x: { man: string; woman: string }) => x.man + '~' + x.woman)));
    const tt: Record<string, Tally> = {};
    for (const x of (t.data ?? []) as { man: string; woman: string; yes: number; total: number }[]) tt[x.man + '~' + x.woman] = { yes: Number(x.yes), total: Number(x.total) };
    setTallies(tt);
    const s: Record<string, string> = {};
    for (const x of (sg.data ?? []) as { man: string; woman: string; by_user: string }[]) if (x.by_user !== me) s[x.man + '~' + x.woman] ??= x.by_user;
    setSuggested(s);
    setBlocked(new Set((b.data ?? []).map((x: { blocked: string }) => x.blocked)));
    setLoading(false);
  }, [me]);
  useEffect(() => { load(); }, [load]);

  const queue = useMemo<Pair[]>(() => {
    const ok = people.filter((p) => !blocked.has(p.id) && p.id !== me);
    const men = ok.filter((p) => p.gender === 'm'), women = ok.filter((p) => p.gender === 'w');
    const out: (Pair & { k: number })[] = [];
    for (const m of men) for (const w of women) {
      const key = m.id + '~' + w.id;
      if (mine.has(key) || !fits(m, w) || !fits(w, m)) continue;
      out.push({ m, w, key, by: suggested[key], k: (suggested[key] ? -1000 : 0) + (tallies[key]?.total ?? 0) + Math.random() });
    }
    return out.sort((a, b) => a.k - b.k);
  }, [people, mine, suggested, tallies, blocked, me]);

  const pair = queue[0];
  const byName = pair?.by ? people.find((p) => p.id === pair.by)?.name : undefined;

  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2600); };

  const vote = useCallback(async (value: 1 | -1) => {
    if (!pair || !me) return;
    Animated.timing(pos, { toValue: { x: value * 500, y: 0 }, duration: 250, useNativeDriver: false }).start(() => pos.setValue({ x: 0, y: 0 }));
    setMine((s) => new Set(s).add(pair.key));
    const { error } = await supabase.from('votes').upsert({ voter: me, man: pair.m.id, woman: pair.w.id, value });
    if (error) { say('Your vote couldn’t be saved. Try again.'); setMine((s) => { const n = new Set(s); n.delete(pair.key); return n; }); return; }
    const before = tallies[pair.key] ?? { yes: 0, total: 0 };
    const now = { yes: before.yes + (value === 1 ? 1 : 0), total: before.total + 1 };
    setTallies((t) => ({ ...t, [pair.key]: now }));
    const agree = value === 1 ? now.yes : now.total - now.yes;
    say(now.total > 1 ? `${agree} of ${now.total} agree with you${!isCruise(before.yes, before.total) && isCruise(now.yes, now.total) ? ' — it’s a cruise!' : ''}` : `First vote on ${pair.w.name} & ${pair.m.name}!`);
  }, [pair, me, pos, tallies]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 10,
    onPanResponderMove: Animated.event([null, { dx: pos.x }], { useNativeDriver: false }),
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dx) > 110) vote(g.dx > 0 ? 1 : -1);
      else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  }), [pos, vote]);

  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-15deg', '0deg', '15deg'] });
  const yesO = pos.x.interpolate({ inputRange: [0, 110], outputRange: [0, 1], extrapolate: 'clamp' });
  const noO = pos.x.interpolate({ inputRange: [-110, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <View style={st.bar}>
        <Pressable accessibilityLabel="Filters and settings" onPress={() => router.push('/main/settings')} style={st.icon}><Text style={{ fontSize: 22 }}>⚲</Text></Pressable>
        <Logo size="small" />
        <View style={st.icon} />
      </View>
      {!!toast && <View style={st.toast}><Text style={{ color: '#fff', fontWeight: '600' }}>{toast}</Text></View>}
      <View style={{ flex: 1, paddingHorizontal: 14 }}>
        {loading ? <ActivityIndicator color={C.magenta} style={{ marginTop: 80 }} /> : !pair ? (
          <View style={st.empty}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, textAlign: 'center' }}>{people.length < 2 ? 'The pool is filling up' : 'You’ve voted on every couple'}</Text>
            <Text style={{ color: C.soft, textAlign: 'center' }}>Come back when new singles join{profile ? `, ${profile.name}` : ''}.</Text>
          </View>
        ) : (
          <Animated.View {...pan.panHandlers} style={{ flex: 1, transform: [{ translateX: pos.x }, { rotate }] }}>
            {byName && <Text style={st.tag}>Suggested for you to vote on</Text>}
            <View style={st.grid}>
              <Face p={pair.w} /><Face p={pair.m} />
              <DancePreview key={'w' + pair.w.id} uri={mediaUrl('videos', pair.w.video_path)} woman style={st.tile} />
              <DancePreview key={'m' + pair.m.id} uri={mediaUrl('videos', pair.m.video_path)} style={st.tile} />
            </View>
            <Animated.Text style={[st.stamp, { color: C.magenta, borderColor: C.magenta, opacity: yesO }]}>HAPPINESS</Animated.Text>
            <Animated.Text style={[st.stamp, { color: '#555', borderColor: '#555', opacity: noO }]}>HEARTBREAK</Animated.Text>
          </Animated.View>
        )}
      </View>
      {pair && <Text style={st.ask}>Should {pair.w.name} and {pair.m.name} date?</Text>}
      <View style={st.choices}>
        <Pressable accessibilityLabel="Heartbreak" onPress={() => vote(-1)} style={st.choice}><Text style={{ fontSize: 30 }}>💔</Text><Text style={st.cl}>← Heartbreak</Text></Pressable>
        <Pressable accessibilityLabel="Happiness" onPress={() => vote(1)} style={st.choice}><Text style={{ fontSize: 30 }}>💗</Text><Text style={st.cl}>Happiness →</Text></Pressable>
      </View>
    </SafeAreaView>
  );
}

let voicePlayer: ReturnType<typeof createAudioPlayer> | null = null;
function Face({ p }: { p: Profile }) {
  const photo = mediaUrl('photos', p.photo_path), voice = mediaUrl('voices', p.voice_path);
  return (
    <View style={st.tile}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
             : <Swatch colors={p.gender === 'w' ? C.womanFace : C.manFace} style={StyleSheet.absoluteFill}><Text style={{ color: '#fff', fontSize: 40, fontWeight: '800' }}>{p.name[0]?.toUpperCase()}</Text></Swatch>}
      <View style={st.cap}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{p.name}, {p.age}</Text>
        <Text style={{ color: '#fff', fontSize: 12 }}>{p.city}</Text>
        {voice && <Pressable accessibilityLabel={`Play ${p.name}’s voice greeting`} onPress={() => { voicePlayer?.remove(); voicePlayer = createAudioPlayer({ uri: voice }); voicePlayer.play(); }} style={st.vbtn}><Text style={{ fontSize: 12, fontWeight: '700', color: C.ink }}>▶ Voice</Text></Pressable>}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 6 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48.5%', height: '49%', borderRadius: 18, overflow: 'hidden' },
  cap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 8, backgroundColor: 'rgba(30,0,35,0.45)' },
  vbtn: { alignSelf: 'flex-start', marginTop: 4, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  tag: { position: 'absolute', zIndex: 3, top: 8, left: 8, backgroundColor: C.gold, color: C.ink, fontWeight: '700', fontSize: 12, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, overflow: 'hidden' },
  stamp: { position: 'absolute', top: '42%', alignSelf: 'center', fontSize: 26, fontWeight: '900', borderWidth: 4, paddingHorizontal: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.9)', transform: [{ rotate: '-10deg' }] },
  ask: { textAlign: 'center', fontWeight: '700', color: C.ink, marginTop: 8 },
  choices: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12 },
  choice: { alignItems: 'center', gap: 2, minWidth: 90, minHeight: 64 },
  cl: { fontSize: 13, fontWeight: '700', color: C.soft },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, borderRadius: 22, padding: 20 },
  toast: { position: 'absolute', top: 100, alignSelf: 'center', zIndex: 10, backgroundColor: C.ink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 },
});
