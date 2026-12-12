import { Stack } from 'expo-router';
import { View } from 'react-native';
import { TabBar } from '../../components/TabBar';
import { C } from '../../lib/theme';

/** Every main screen sits above the bottom option bar. Tabs switch in place; settings and a chat slide in. */
export default function MainLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
        </Stack>
      </View>
      <TabBar />
    </View>
  );
}
