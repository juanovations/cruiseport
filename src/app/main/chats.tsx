import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Fine, Screen, Swatch, Title } from '../../components/ui';
import { loadTopCruises, TopCruise } from '../../lib/cruises';
import { useSession } from '../../lib/session';
import { mediaUrl, supabase } from '../../lib/supabase';
import { C } from '../../lib/theme';

type Last = Record<string, { body: string; at: string; mine: boolean }>;

/** Chats tab: your Top Cruises, the people the crowd voted for you, ready to talk. */
export default function ChatsTab() {
  const { session } = useSession();
  const me = session?.user.id;
  const [list, setList] = useState<TopCruise[]>([]);
  const [last, setLast] = useState<Last>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!me) return;
    const top = await loadTopCruises(me);
    setList(top);
    const { data } = await supabase.from('messages').select('sender,recipient,body,created_at').or(`sender.eq.${me},recipient.eq.${me}`).order('created_at', { ascending: false }).limit(300);
    const l: Last = {};
    for (const m of (data ?? []) as { sender: string; recipient: string; body: string; created_at: string }[]) {
      const other = m.sender === me ? m.recipient : m.sender;
      l[other] ??= { body: m.body, at: m.created_at, mine: m.sender === me };
    }
    setLast(l);
    setLoading(false);
  }, [me]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen tabbed>
      <Title>Chats</Title>
      <Text style={{ color: C.soft }}>Your Top Cruises: the people the crowd voted for you.</Text>
      {loading ? <ActivityIndicator color={C.magenta} /> : !list.length ? (
        <View style={st.empty}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, textAlign: 'center' }}>No cruises yet</Text>
          <Fine>When at least 3 people vote on you and someone, and 60% or more choose Cruise em, they show up here and you can start talking.</Fine>
        </View>
      ) : list.map(({ partner: p, yes, total }) => {
        const photo = mediaUrl('photos', p.photo_path);
        const l = last[p.id];
        return (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Chat with ${p.name}`} onPress={() => router.push({ pathname: '/main/chat/[id]', params: { id: p.id } })} style={st.row}>
            <View style={st.avatar}>
              {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
                     : <Swatch colors={p.gender === 'w' ? C.womanFace : C.manFace} style={StyleSheet.absoluteFill}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 22 }}>{p.name[0]?.toUpperCase()}</Text></Swatch>}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>{p.name}, {p.age}</Text>
              <Text numberOfLines={1} style={{ color: C.soft }}>{l ? `${l.mine ? 'You: ' : ''}${l.body}` : 'Say hi — you two got cruised!'}</Text>
            </View>
            <Text style={st.hearts}>💗 {yes}/{total}</Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 18, padding: 10, minHeight: 72 },
  avatar: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden' },
  hearts: { fontWeight: '700', color: C.magenta, fontSize: 13 },
  empty: { alignItems: 'center', gap: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, borderRadius: 22, padding: 24, marginTop: 10 },
});
