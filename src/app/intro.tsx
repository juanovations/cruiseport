import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Dancer } from '../components/Dancer';
import { Btn, Logo, Screen, Swatch } from '../components/ui';
import { C } from '../lib/theme';

export default function Intro() {
  const tile = { flex: 1, height: 130, borderRadius: 18 } as const;
  return (
    <Screen>
      <Logo />
      <Text style={{ textAlign: 'center', color: C.ink, fontSize: 15, lineHeight: 21 }}>
        Cruiseport takes your picture and cruises you with someone. Other people then vote on you and your cruisemate, as a couple.
        You vote <Text style={{ fontWeight: '800' }}>Heartbreak</Text> or <Text style={{ fontWeight: '800' }}>Happiness</Text> on other cruiser couples,
        and receive the Top Cruiser that other people voted for you to start a conversation with.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Swatch colors={C.womanFace} style={tile}><Text style={big}>W</Text></Swatch>
        <Swatch colors={C.manFace} style={tile}><Text style={big}>M</Text></Swatch>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Swatch colors={C.womanDance} style={tile}><Dancer woman /></Swatch>
        <Swatch colors={C.manDance} style={tile}><Dancer /></Swatch>
      </View>
      <Btn title="Get started" onPress={() => router.push('/start')} />
    </Screen>
  );
}
const big = { color: '#fff', fontSize: 44, fontWeight: '800' } as const;
