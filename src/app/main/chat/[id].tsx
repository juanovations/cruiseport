import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../../../lib/session';
import { Profile, supabase } from '../../../lib/supabase';
import { C } from '../../../lib/theme';

type Msg = { id: number; sender: string; recipient: string; body: string; created_at: string; voice_path?: string | null };

/** Voice messages (recorded on Apple Watch) live in the private "voicemsgs" bucket. */
let voicePlayer: AudioPlayer | null = null;
async function playVoice(path: string) {
  const { data, error } = await supabase.storage.from('voicemsgs').createSignedUrl(path, 600);
  if (error || !data) { Alert.alert('Couldn’t play that voice message.'); return; }
  voicePlayer?.remove();
  voicePlayer = createAudioPlayer({ uri: data.signedUrl });
  voicePlayer.play();
}

/** One private chat with a Top Cruise. Only couples the crowd cruised can message each other. */
export default function Chat() {
  const raw = useLocalSearchParams<{ id: string }>().id;
  const id = typeof raw === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw) ? raw : undefined;
  const { session } = useSession();
  const me = session?.user.id;
  const [them, setThem] = useState<Profile | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);

  const load = useCallback(async () => {
    if (!me || !id) return;
    const [p, m] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
      supabase.from('messages').select('*').or(`and(sender.eq.${me},recipient.eq.${id}),and(sender.eq.${id},recipient.eq.${me})`).order('created_at').limit(500),
    ]);
    setThem((p.data as Profile) ?? null);
    setMsgs((m.data as Msg[]) ?? []);
  }, [me, id]);
  useEffect(() => { load(); }, [load]);

  // New messages arrive live
  useEffect(() => {
    if (!me || !id) return;
    const ch = supabase.channel(`chat-${me}-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient=eq.${me}` }, (e) => {
        const m = e.new as Msg;
        if (m.sender === id) setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [me, id]);

  const send = async () => {
    const body = text.trim();
    if (!body || !me || !id || sending) return;
    setSending(true);
    const { data, error } = await supabase.from('messages').insert({ sender: me, recipient: id, body: body.slice(0, 1000) }).select().single();
    setSending(false);
    if (error) return Alert.alert('Message not sent', 'You can only message your Top Cruises. Try again in a moment.');
    setText('');
    setMsgs((x) => [...x, data as Msg]);
  };

  const block = (kind: 'uncruise' | 'block') => Alert.alert(kind === 'block' ? `Block ${them?.name ?? 'this person'}?` : `Uncruise ${them?.name ?? 'this person'}?`,
    kind === 'block' ? 'You won’t see each other or be able to message.' : 'This chat closes and they leave your Top Cruises.', [
      { text: 'Cancel', style: 'cancel' },
      { text: kind === 'block' ? 'Block' : 'Uncruise', style: 'destructive', onPress: async () => {
        if (!me || !id) return;
        await supabase.from('blocks').upsert({ blocker: me, blocked: id, kind });
        router.replace('/main/chats');
      } },
    ]);
  const report = () => Alert.alert(`Report ${them?.name ?? 'this person'}?`, 'ClubBooks reviews every report.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Report', style: 'destructive', onPress: async () => { if (me && id) await supabase.from('reports').insert({ reporter: me, reported: id, reason: 'Reported from chat' }); Alert.alert('Thanks. ClubBooks will review it.'); } },
  ]);
  const more = () => Alert.alert(them?.name ?? 'Options', undefined, [
    { text: 'Uncruise', onPress: () => block('uncruise') },
    { text: 'Report', onPress: report },
    { text: 'Block', style: 'destructive', onPress: () => block('block') },
    { text: 'Cancel', style: 'cancel' },
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <View style={st.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Chats" onPress={() => router.replace('/main/chats')} style={st.icon}><Text style={{ fontSize: 26, color: C.ink }}>‹</Text></Pressable>
        <Text style={{ flex: 1, fontWeight: '800', fontSize: 18, color: C.ink }}>{them ? `${them.name}, ${them.age}` : 'Chat'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="More options" onPress={more} style={st.icon}><Text style={{ fontSize: 22, color: C.ink }}>⋯</Text></Pressable>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 14, gap: 8, flexGrow: 1, justifyContent: msgs.length ? 'flex-end' : 'center' }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text style={{ textAlign: 'center', color: C.soft }}>The crowd cruised you two. Say hi!</Text>}
          renderItem={({ item }) => {
            const mine = item.sender === me;
            if (item.voice_path) {
              const path = item.voice_path;
              return (
                <Pressable accessibilityRole="button" accessibilityLabel="Play voice message" onPress={() => playVoice(path)} style={[st.msg, mine ? st.mine : st.theirs]}>
                  <Text style={{ color: mine ? '#fff' : C.ink, fontWeight: '700' }}>▶ {item.body.replace(/^🎤\s*/, '')}</Text>
                </Pressable>
              );
            }
            return <Text style={[st.msg, mine ? st.mine : st.theirs]}>{item.body}</Text>;
          }}
        />
        <View style={st.compose}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message"
            placeholderTextColor="#b49ab7"
            accessibilityLabel="Message"
            multiline
            maxLength={1000}
            autoCapitalize="sentences"
            autoCorrect
            spellCheck
            style={st.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={send} disabled={!text.trim() || sending} style={[st.send, (!text.trim() || sending) && { opacity: 0.5 }]}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  msg: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, overflow: 'hidden', fontSize: 16 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.magenta, color: '#fff' },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.card, color: C.ink },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: C.ink },
  send: { minHeight: 44, minWidth: 64, borderRadius: 22, backgroundColor: C.magenta, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
