import { createAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Field, Fine, Screen, Swatch, Title } from '../../components/ui';
import { DancePreview } from '../onboard/video';
import { useSession } from '../../lib/session';
import { SOCIALS } from '../../lib/socials';
import { mediaUrl, supabase } from '../../lib/supabase';
import { C } from '../../lib/theme';

/** Profile tab: what other singles see, plus quick edits and the way to Settings. */
export default function ProfileTab() {
  const { profile, refreshProfile } = useSession();
  const [city, setCity] = useState(profile?.city ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCity(profile?.city ?? ''); setBio(profile?.bio ?? ''); }, [profile]);
  if (!profile) return <Screen tabbed><Fine>Loading your profile…</Fine></Screen>;

  const photo = mediaUrl('photos', profile.photo_path);
  const voice = mediaUrl('voices', profile.voice_path);
  const changed = city !== (profile.city ?? '') || bio !== (profile.bio ?? '');

  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ city: city.trim().slice(0, 40), bio: bio.trim().slice(0, 200), updated_at: new Date().toISOString() }).eq('id', profile.id);
    setBusy(false);
    if (error) return Alert.alert('Couldn’t save your profile. Try again.');
    await refreshProfile();
  };

  return (
    <Screen tabbed>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Title>Profile</Title>
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/main/settings')} style={st.gear}>
          <Text style={{ fontWeight: '700', color: C.magenta }}>Settings</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={st.tile}>
          {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
                 : <Swatch colors={profile.gender === 'w' ? C.womanFace : C.manFace} style={StyleSheet.absoluteFill}><Text style={{ color: '#fff', fontSize: 44, fontWeight: '800' }}>{profile.name[0]?.toUpperCase()}</Text></Swatch>}
        </View>
        <DancePreview uri={mediaUrl('videos', profile.video_path)} woman={profile.gender === 'w'} style={st.tile} />
      </View>
      <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>{profile.name}, {profile.age}</Text>
      {voice ? <Btn title="▶ Play my voice greeting" kind="ghost" onPress={() => createAudioPlayer({ uri: voice }).play()} /> : <Fine center={false}>No voice greeting yet.</Fine>}
      <Field label="City" value={city} onChangeText={setCity} maxLength={40} placeholder="Where you dock" />
      <Field label="About me" value={bio} onChangeText={setBio} maxLength={200} multiline placeholder="A line or two about you" style={[st.bio]} />
      {changed && <Btn title="Save changes" busy={busy} onPress={save} />}
      {SOCIALS.some((s) => profile.socials?.[s.k]) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SOCIALS.filter((s) => profile.socials?.[s.k]).map((s) => (
            <Pressable key={s.k} accessibilityRole="link" accessibilityLabel={`Open my ${s.name}`} onPress={() => Linking.openURL(s.url(profile.socials[s.k]!))} style={st.chip}>
              <Text style={{ fontWeight: '700', color: C.ink }}>{s.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  tile: { flex: 1, aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden' },
  gear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  chip: { borderWidth: 1.5, borderColor: C.line, borderRadius: 99, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', backgroundColor: C.card },
  bio: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
});
