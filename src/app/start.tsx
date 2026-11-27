import { router } from 'expo-router';
import { View } from 'react-native';
import { Btn, Fine, Logo, Screen } from '../components/ui';

export default function Start() {
  return (
    <Screen style={{ justifyContent: 'center' }}>
      <Logo />
      <View style={{ height: 40 }} />
      <Btn title="Continue with Facebook" onPress={() => router.push('/facebook')} />
      <Btn title="Use another option" kind="ghost" onPress={() => router.push('/email')} />
      <Fine>Don’t worry, we will never post anything to Facebook.</Fine>
    </Screen>
  );
}
