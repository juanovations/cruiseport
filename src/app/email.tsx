import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Btn, Field, Fine, Screen, Title } from '../components/ui';
import { useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';

/** Real email verification: Supabase emails a 6-digit code and checks it. */
export default function Email() {
  const { refreshProfile } = useSession();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr('Enter a valid email address.'); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) { setErr('We couldn’t send the code. Check the address and try again.'); return; }
    setSent(true);
  };
  const verify = async () => {
    if (!/^\d{6}$/.test(code)) { setErr('Enter the 6-digit code from the email.'); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    setBusy(false);
    if (error) { setErr('That code didn’t work. Check it, or send a new one.'); return; }
    await refreshProfile();
    router.replace('/');
  };

  return (
    <Screen>
      <Title>What’s your email?</Title>
      {!sent ? (
        <>
          <Text style={{ color: C.ink }}>We’ll email you a 6-digit code to verify it.</Text>
          <Field label="Email" value={email} onChangeText={(t) => { setEmail(t); setErr(''); }} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
          {!!err && <Text style={{ color: C.danger }}>{err}</Text>}
          <Btn title="Send code" busy={busy} onPress={send} />
        </>
      ) : (
        <>
          <Text style={{ color: C.ink }}>Enter the 6-digit code we sent to <Text style={{ fontWeight: '800' }}>{email.trim()}</Text>.</Text>
          <Field label="Verification code" value={code} onChangeText={(t) => { setCode(t.replace(/\D/g, '').slice(0, 6)); setErr(''); }} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" placeholder="123456" />
          {!!err && <Text style={{ color: C.danger }}>{err}</Text>}
          <Btn title="Verify" busy={busy} onPress={verify} />
          <Btn title="Send a new code" kind="plain" onPress={send} />
        </>
      )}
      <Fine>Your email stays private: it isn’t shown on your profile.</Fine>
    </Screen>
  );
}
