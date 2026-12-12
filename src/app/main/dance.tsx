import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Btn, Fine, Screen, Title } from '../../components/ui';
import { DancePreview } from '../onboard/video';
import { loadSingles, sendCruise } from '../../lib/cruises';
import { useSession } from '../../lib/session';
import { mediaUrl, Profile } from '../../lib/supabase';
import { C } from '../../lib/theme';

/** Dancing Cruises tab: watch dance videos, pick a woman and a man, and cruise them up. */
export default function DanceTab() {
  const { session } = useSession();
  const me = session?.user.id;
  const [people, setPeople] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [w, setW] = useState<Profile | null>(null);
  const [m, setM] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');

  const load = useCallback(async () => { if (!me) return; setPeople(await loadSingles(me)); setLoading(false); }, [me]);
  useEffect(() => { load(); }, [load]);

  const women = people.filter((p) => p.gender === 'w'), men = people.filter((p) => p.gender === 'm');

  const go = async () => {
    if (!me || !w || !m) return;
    setBusy(true);
    try {
      await sendCruise(me, w, m);
      setSent(`Cruise sent! ${w.name} & ${m.name} are in the vote, and your cruises will see them first.`);
      setW(null); setM(null);
    } catch {
      Alert.alert('That cruise couldn’t be sent. Try again.');
    }
    setBusy(false);
  };

  return (
    <Screen tabbed>
      <Title>Dancing Cruises</Title>
      <Text style={{ color: C.soft }}>Pick a woman and a man by their dance videos, then cruise them up.</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stage p={w} woman label="Woman" />
        <Stage p={m} label="Man" />
      </View>
      <Btn title="Cruise us up!" busy={busy} disabled={!w || !m} onPress={go} />
      {!!sent && <Text accessibilityLiveRegion="polite" style={st.sent}>{sent}</Text>}
      {loading ? <ActivityIndicator color={C.magenta} /> : (
        <>
          <Row title="Women" list={women} picked={w} onPick={(p) => { setW(p); setSent(''); }} />
          <Row title="Men" list={men} picked={m} onPick={(p) => { setM(p); setSent(''); }} />
          {!people.length && <Fine>No dancers at the port yet. Check back as singles join.</Fine>}
        </>
      )}
    </Screen>
  );
}

function Stage({ p, woman, label }: { p: Profile | null; woman?: boolean; label: string }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <DancePreview key={p?.id ?? label} uri={p ? mediaUrl('videos', p.video_path) : null} woman={woman} style={st.stage} />
      <Text style={{ textAlign: 'center', fontWeight: '700', color: C.ink }}>{p ? `${p.name}, ${p.age}` : `Pick a ${label.toLowerCase()}`}</Text>
    </View>
  );
}

function Row({ title, list, picked, onPick }: { title: string; list: Profile[]; picked: Profile | null; onPick: (p: Profile) => void }) {
  if (!list.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {list.map((p) => {
          const on = picked?.id === p.id;
          return (
            <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Pick ${p.name}, ${p.age}`} onPress={() => onPick(p)} style={[st.pick, on && { borderColor: C.magenta }]}>
              <DancePreview uri={mediaUrl('videos', p.video_path)} woman={p.gender === 'w'} style={st.thumb} />
              <Text numberOfLines={1} style={{ fontWeight: '700', color: C.ink, textAlign: 'center' }}>{p.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 3 / 4, borderRadius: 20 },
  pick: { width: 104, gap: 4, borderWidth: 3, borderColor: 'transparent', borderRadius: 18, padding: 3 },
  thumb: { width: '100%', height: 130, borderRadius: 14 },
  sent: { backgroundColor: C.ink, color: '#fff', fontWeight: '600', padding: 12, borderRadius: 14, overflow: 'hidden' },
});
