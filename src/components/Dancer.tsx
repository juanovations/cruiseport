import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

const AG = Animated.createAnimatedComponent(G);

/** Animated stick-figure dancer shown when someone hasn't added a dance video yet. */
export function Dancer({ woman = false, size = 90 }: { woman?: boolean; size?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.timing(t, { toValue: 0, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const sway = t.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] });
  const armL = t.interpolate({ inputRange: [0, 1], outputRange: [-35, 35] });
  const armR = t.interpolate({ inputRange: [0, 1], outputRange: [35, -35] });
  return (
    <View style={{ width: size, height: size * 1.3 }}>
      <Svg viewBox="0 0 100 130" width={size} height={size * 1.3}>
        <AG rotation={sway as unknown as number} origin="50, 100">
          <Circle cx="50" cy="22" r="12" fill="#fff" />
          <Path d="M50 36v44" stroke="#fff" strokeWidth={7} strokeLinecap="round" />
          {woman && <Path d="M50 62l-20 30h40z" fill="#fff" />}
          <AG rotation={armL as unknown as number} origin="50, 44"><Path d="M50 44l-26 10" stroke="#fff" strokeWidth={7} strokeLinecap="round" /></AG>
          <AG rotation={armR as unknown as number} origin="50, 44"><Path d="M50 44l26 10" stroke="#fff" strokeWidth={7} strokeLinecap="round" /></AG>
          <Path d="M50 80l-14 38M50 80l14 38" stroke="#fff" strokeWidth={7} strokeLinecap="round" />
        </AG>
      </Svg>
    </View>
  );
}
