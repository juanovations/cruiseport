import { router, usePathname } from 'expo-router';
import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { C } from '../lib/theme';

type Tab = { href: '/main/profile' | '/main/dance' | '/main/game' | '/main/create' | '/main/chats'; label: string; icon: (color: string) => ReactElement };

const stroke = { strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

/** The five tabs, in the order of the bottom bar. */
export const TABS: Tab[] = [
  { href: '/main/profile', label: 'Profile', icon: (c) => (
    <Svg width={26} height={26} viewBox="0 0 24 24"><Circle cx={12} cy={8} r={4} stroke={c} {...stroke} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" stroke={c} {...stroke} /></Svg>
  ) },
  { href: '/main/dance', label: 'Dancing Cruises', icon: (c) => (
    <Svg width={26} height={26} viewBox="0 0 24 24"><Circle cx={13} cy={4} r={2} stroke={c} {...stroke} /><Path d="M13 7l-2 6 3 3v5M11 13l-4 2M13 9l5-2M11 13l-3 7" stroke={c} {...stroke} /></Svg>
  ) },
  { href: '/main/game', label: 'Cruises', icon: (c) => (
    <Svg width={26} height={26} viewBox="0 0 24 24"><Path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" stroke={c} {...stroke} /><Path d="M2 21q2.5-1.5 5 0t5 0 5 0 5 0" stroke={c} {...stroke} /></Svg>
  ) },
  { href: '/main/create', label: 'Create Cruises', icon: (c) => (
    <Svg width={26} height={26} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={9} stroke={c} {...stroke} /><Path d="M12 8v8M8 12h8" stroke={c} {...stroke} /></Svg>
  ) },
  { href: '/main/chats', label: 'Chats', icon: (c) => (
    <Svg width={26} height={26} viewBox="0 0 24 24"><Path d="M21 11.5a8.5 8.5 0 01-12.4 7.6L3 21l1.9-5.4A8.5 8.5 0 1121 11.5z" stroke={c} {...stroke} /></Svg>
  ) },
];

/** Bottom option bar, like the big dating apps: tap a tab to open that feature. */
export function TabBar() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = path === t.href || (t.href === '/main/chats' && path.startsWith('/main/chat/')) || (t.href === '/main/profile' && path === '/main/settings');
        const color = on ? C.magenta : C.soft;
        return (
          <Pressable
            key={t.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
            onPress={() => { if (!on) router.replace(t.href); }}
            style={st.tab}
          >
            {t.icon(color)}
            <Text style={[st.label, { color, fontWeight: on ? '800' : '600' }]} numberOfLines={2}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 52, paddingHorizontal: 2 },
  label: { fontSize: 11, textAlign: 'center', lineHeight: 13 },
});
