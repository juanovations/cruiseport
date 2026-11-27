import { Redirect } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { Logo, Screen } from '../components/ui';
import { useSession } from '../lib/session';
import { configured } from '../lib/supabase';
import { C } from '../lib/theme';

export default function Gate() {
  const { session, profile, loading } = useSession();
  if (!configured) {
    return (
      <Screen>
        <Logo />
        <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink, textAlign: 'center', marginTop: 20 }}>Almost ready to sail</Text>
        <Text style={{ color: C.soft, textAlign: 'center' }}>
          This build isn’t connected to the Cruiseport database yet. ClubBooks needs to add the Supabase project URL and key
          (EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY) and rebuild.
        </Text>
      </Screen>
    );
  }
  if (loading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.magenta} /></View>;
  if (!session) return <Redirect href="/intro" />;
  if (!profile) return <Redirect href="/onboard/photo" />;
  return <Redirect href="/main/game" />;
}
