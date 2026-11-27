import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Btn, Field, Fine, Screen, Title } from '../components/ui';
import { draft } from '../lib/session';
import { handleOf, okHandle, SOCIALS } from '../lib/socials';
import { C } from '../lib/theme';

const FB = SOCIALS.find((x) => x.k === 'fb')!;

export default function Facebook() {
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const h = handleOf(v);
  const ok = okHandle(h);
  return (
    <Screen>
      <View style={{ alignSelf: 'center', width: 96, height: 96, borderRadius: 48, backgroundColor: '#1877f2', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontSize: 56, fontWeight: '800', marginTop: 8 }}>f</Text>
      </View>
      <Title center>Link your Facebook</Title>
      <Text style={{ textAlign: 'center', color: C.ink }}>Enter your Facebook username or paste your profile link. Your Cruiseport profile will link to your Facebook account.</Text>
      <Field label="Facebook username or profile link" value={v} onChangeText={(t) => { setV(t); setErr(''); }} autoCapitalize="none" autoCorrect={false} placeholder="facebook.com/your.name" />
      {ok && <Text style={{ color: '#178a55', fontWeight: '700' }} onPress={() => Linking.openURL(FB.url(h))}>✓ Will link to {FB.url(h).replace('https://www.', '')} ↗</Text>}
      {!!err && <Text style={{ color: C.danger }}>{err}</Text>}
      <Btn title="Continue" onPress={() => { if (!ok) { setErr('Enter your Facebook username or profile link.'); return; } draft.fb = h; router.push('/email'); }} />
      <Btn title="Skip for now" kind="plain" onPress={() => router.push('/email')} />
      <Fine>Cruiseport doesn’t sign in to Facebook or see your password, and we will never post anything to Facebook. Tap the link above to check it opens your profile.</Fine>
    </Screen>
  );
}
