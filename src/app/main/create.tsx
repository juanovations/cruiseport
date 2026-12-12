import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Field, Fine, Screen, Swatch, Title } from '../../components/ui';
import { loadSingles, sendCruise } from '../../lib/cruises';
import { useSession } from '../../lib/session';
import { mediaUrl, Profile } from '../../lib/supabase';
import { C } from '../../lib/theme';

/** Create Cruises tab: type in the Cruisemates, then send the couple out for your cruises to vote on. */
export default function CreateTab() {
  const { session } = useSession();
  const me = session?.user.id;
  const [people, setPeople] = useState<Profile[]>([]);
  const [wq, setWq] = useState('');
  const [mq, setMq] = useState('');
  const [w, setW] = useState<Profile | null>(null);
  const [m, setM] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');

  const load = useCallback(async () => { if (me) setPeople(await loadSingles(me)); }, [me]);
  useEffect(() => { load(); }, [load]);

  const match = (g: 'w' | 'm', q: string) => {
    const t = q.trim().toLowerCase();
    return t ? people.filter((p) => p.gender === g && p.name.toLowerCase().includes(t)).slice(0, 5) : [];
  };
  const wHits = useMemo(() => (w ? [] : match('w', wq)), [people, wq, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const mHits = useMemo(() => (m ? [] : match('m', mq)), [people, mq, m]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = async () => {
    if (!me || !w || !m) return;
    setBusy(true);
    try {
      await sendCruise(me, w, m);
      setSent(`Cruise sent! ${w.name} & ${m.name} are out for your cruises to vote on.`);
      setW(null); setM(null); setWq(''); setMq('');
    } catch {
      Alert.alert('That cruise couldn’t be sent. Try again.');
    }
    setBusy(false);
  };

  return (
    <Screen tabbed>
      <Title>Create Cruises</Title>
      <Text style={{ color: C.soft }}>Type in the Cruisemates: one woman and one man you think belong together.</Text>
      <Picker label="Woman" query={wq} setQuery={(t) => { setWq(t); setW(null); setSent(''); }} picked={w} hits={wHits} onPick={(p) => { setW(p); setWq(p.name); }} />
      <Picker label="Man" query={mq} setQuery={(t) => { setMq(t); setM(null); setSent(''); }} picked={m} hits={mHits} onPick={(p) => { setM(p); setMq(p.name); }} />
      {w && m && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Face p={w} /><Face p={m} />
        </View>
      )}
      <Btn title="Cruise them out!" busy={busy} disabled={!w || !m} onPress={go} />
      {!!sent && <Text accessibilityLiveRegion="polite" style={st.sent}>{sent}</Text>}
      <Fine>Every couple you send lands in the Cruises vote, and your cruises see it first.</Fine>
    </Screen>
  );
}

function Picker({ label, query, setQuery, picked, hits, onPick }: { label: string; query: string; setQuery: (t: string) => void; picked: Profile | null; hits: Profile[]; onPick: (p: Profile) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Field label={label} value={query} onChangeText={setQuery} placeholder={`Type a ${label.toLowerCase()}’s name`} autoCapitalize="words" autoCorrect={false} />
      {picked && <Text style={{ color: C.magenta, fontWeight: '700' }}>✓ {picked.name}, {picked.age}{picked.city ? ` · ${picked.city}` : ''}</Text>}
      {hits.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Choose ${p.name}, ${p.age}`} onPress={() => onPick(p)} style={st.hit}>
          <Text style={{ fontWeight: '700', color: C.ink }}>{p.name}, {p.age}</Text>
          {!!p.city && <Text style={{ color: C.soft }}>{p.city}</Text>}
        </Pressable>
      ))}
      {!picked && query.trim().length > 0 && hits.length === 0 && <Fine center={false}>No {label.toLowerCase()} by that name yet.</Fine>}
    </View>
  );
}

function Face({ p }: { p: Profile }) {
  const photo = mediaUrl('photos', p.photo_path);
  return (
    <View style={st.face}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
             : <Swatch colors={p.gender === 'w' ? C.womanFace : C.manFace} style={StyleSheet.absoluteFill}><Text style={{ color: '#fff', fontSize: 40, fontWeight: '800' }}>{p.name[0]?.toUpperCase()}</Text></Swatch>}
      <Text style={st.cap}>{p.name}, {p.age}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  hit: { minHeight: 48, borderRadius: 14, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  face: { flex: 1, aspectRatio: 3 / 4, borderRadius: 18, overflow: 'hidden' },
  cap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 8, color: '#fff', fontWeight: '800', backgroundColor: 'rgba(30,0,35,0.45)' },
  sent: { backgroundColor: C.ink, color: '#fff', fontWeight: '600', padding: 12, borderRadius: 14, overflow: 'hidden' },
});
