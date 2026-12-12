import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Switch, Text, View } from 'react-native';
import { Btn, Field, Fine, Logo, Screen, Title } from '../../components/ui';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { C } from '../../lib/theme';

/** Wireframes 19 + 20: settings, and contact & FAQ. */
export default function Settings() {
  const { profile, refreshProfile } = useSession();
  const [pub, setPub] = useState(profile?.is_public ?? true);
  const [min, setMin] = useState(String(profile?.min_age ?? 18));
  const [max, setMax] = useState(String(profile?.max_age ?? 99));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!profile) return router.back();
    let a = Math.max(18, Math.min(99, parseInt(min, 10) || 18)), b = Math.max(a, Math.min(99, parseInt(max, 10) || 99));
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ is_public: pub, min_age: a, max_age: b, updated_at: new Date().toISOString() }).eq('id', profile.id);
    setBusy(false);
    if (error) return Alert.alert('Couldn’t save settings. Try again.');
    await refreshProfile();
    router.back();
  };
  const logOut = async () => { await supabase.auth.signOut(); router.replace('/'); };
  const del = () => Alert.alert('Delete your account?', 'Your profile, photos, videos, voice greeting and votes will be removed. This can’t be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => {
      if (profile) {
        for (const b of ['photos', 'videos', 'voices'] as const) {
          const { data } = await supabase.storage.from(b).list(profile.id);
          if (data?.length) await supabase.storage.from(b).remove(data.map((f) => `${profile.id}/${f.name}`));
        }
        await supabase.from('votes').delete().eq('voter', profile.id);
        await supabase.from('profiles').delete().eq('id', profile.id);
      }
      await logOut();
    } },
  ]);

  return (
    <Screen tabbed>
      <Title>Settings</Title>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700', color: C.ink }}>Public profile</Text>
        <Switch value={pub} onValueChange={setPub} trackColor={{ true: C.magenta }} />
      </View>
      <Text style={{ fontWeight: '700', color: C.ink }}>Show me people aged</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label="From" value={min} onChangeText={setMin} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="To" value={max} onChangeText={setMax} keyboardType="number-pad" /></View>
      </View>
      <Btn title="Done" busy={busy} onPress={save} />
      <Title>Contact &amp; FAQ</Title>
      <Fine center={false}>How do cruises work? You’re paired with singles of the opposite sex. When at least 3 people vote and 60% or more choose Cruise em, it’s a cruise and you can message each other.</Fine>
      <Btn title="Email ClubBooks support" kind="ghost" onPress={() => Linking.openURL('mailto:juanovations@gmail.com?subject=Cruiseport%20help')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Btn title="Log out" kind="ghost" onPress={logOut} /></View>
        <View style={{ flex: 1 }}><Btn title="Delete account" kind="ghost" onPress={del} /></View>
      </View>
      <Logo size="small" />
    </Screen>
  );
}
