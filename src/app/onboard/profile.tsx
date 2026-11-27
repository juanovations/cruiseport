import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Btn, Field, Fine, Screen, Title } from '../../components/ui';
import { draft, useSession } from '../../lib/session';
import { handleOf, okHandle, SOCIALS, SocialKey } from '../../lib/socials';
import { Gender, supabase, uploadMedia } from '../../lib/supabase';
import { C } from '../../lib/theme';

/** Wireframe 13: finish your profile, then join the pool. */
export default function ProfileSetup() {
  const { session, refreshProfile } = useSession();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [job, setJob] = useState('');
  const [edu, setEdu] = useState('');
  const [tags, setTags] = useState('');
  const [soc, setSoc] = useState<Partial<Record<SocialKey, string>>>(draft.fb ? { fb: draft.fb } : {});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const a = parseInt(age, 10);
    if (!name.trim()) return Alert.alert('Add your first name.');
    if (!(a >= 18 && a <= 99)) return Alert.alert('You must be 18 or older.');
    if (!gender) return Alert.alert('Choose woman or man.');
    if (!session) return router.replace('/');
    const uid = session.user.id;
    setBusy(true);
    try {
      const photo_path = draft.photoUri ? await uploadMedia('photos', uid, draft.photoUri, 'image/jpeg', 'jpg') : null;
      const video_path = draft.videoUri ? await uploadMedia('videos', uid, draft.videoUri, 'video/mp4', 'mp4') : null;
      const voice_path = draft.voiceUri ? await uploadMedia('voices', uid, draft.voiceUri, 'audio/mp4', 'm4a') : null;
      const { error } = await supabase.from('profiles').upsert({
        id: uid, name: name.trim().slice(0, 24), age: a, gender, city: city.trim().slice(0, 40), bio: bio.trim().slice(0, 200),
        job: job.trim().slice(0, 50), edu: edu.trim().slice(0, 50), tags: tags.trim().slice(0, 80), photo_path, video_path, voice_path, socials: soc,
      });
      if (error) throw error;
      await refreshProfile();
      router.replace('/main/game');
    } catch {
      Alert.alert('Couldn’t save your profile', 'Check your connection and try again.');
    } finally { setBusy(false); }
  };

  const linkSocial = (k: SocialKey, name: string) => {
    Alert.prompt?.(`Your ${name} username`, 'Type your username or paste your profile link.', (v) => {
      const h = handleOf(v ?? '');
      if (!okHandle(h)) { Alert.alert('Enter a valid username.'); return; }
      setSoc((o) => ({ ...o, [k]: h }));
    });
  };

  return (
    <Screen>
      <Title center>Your profile</Title>
      <Field label="First name" value={name} onChangeText={setName} maxLength={24} autoComplete="given-name" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label="Age" value={age} onChangeText={(t) => setAge(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="City" value={city} onChangeText={setCity} maxLength={40} /></View>
      </View>
      <Text style={{ fontWeight: '700', color: C.ink }}>I am a</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['w', 'm'] as Gender[]).map((g) => (
          <Pressable key={g} accessibilityRole="radio" accessibilityState={{ selected: gender === g }} onPress={() => setGender(g)}
            style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: gender === g ? C.magenta : C.line, backgroundColor: gender === g ? '#fde4f1' : C.card }}>
            <Text style={{ fontWeight: '700', color: C.ink }}>{g === 'w' ? 'Woman' : 'Man'}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="About me" value={bio} onChangeText={setBio} maxLength={200} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Field label="Job" value={job} onChangeText={setJob} maxLength={50} placeholder="Add job" />
      <Field label="Education" value={edu} onChangeText={setEdu} maxLength={50} placeholder="Add education" />
      <Field label="Interests" value={tags} onChangeText={setTags} maxLength={80} placeholder="salsa, tacos, live music" />
      <Text style={{ fontWeight: '700', color: C.ink }}>Linked accounts</Text>
      {SOCIALS.map(({ k, label, name: n, url }) => soc[k]
        ? <Fine key={k} center={false}>{n}: {url(soc[k]!).replace('https://www.', '')}</Fine>
        : <Btn key={k} title={label} kind="ghost" onPress={() => linkSocial(k, n)} />)}
      <Btn title="Done" busy={busy} onPress={save} />
    </Screen>
  );
}
