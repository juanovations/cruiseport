import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { C, TAGLINE, TAGLINE2 } from '../lib/theme';
import { SHIPS_SVG } from './shipsSvg';

export function Screen({ children, scroll = true, style, tabbed }: { children: ReactNode; scroll?: boolean; style?: ViewStyle; tabbed?: boolean }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={tabbed ? ['top'] : ['top', 'bottom']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[{ padding: 20, gap: 14, flexGrow: 1 }, style]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1, padding: 16 }, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Logo({ size = 'big' }: { size?: 'big' | 'small' }) {
  const big = size === 'big';
  return (
    <View style={{ alignItems: 'center' }}>
      <SvgXml xml={SHIPS_SVG} width={big ? 280 : 96} height={big ? 131 : 45} opacity={big ? 0.55 : 0.4} />
      <Text style={[s.logo, { fontSize: big ? 44 : 20 }]}>Cruiseport</Text>
      {big && <Text style={s.tag}>{TAGLINE}</Text>}
      {big && <Text style={s.tag2}>{TAGLINE2}</Text>}
    </View>
  );
}

export function Btn({ title, onPress, kind = 'primary', busy, disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'plain'; busy?: boolean; disabled?: boolean }) {
  const off = disabled || busy;
  const inner = busy ? <ActivityIndicator color={kind === 'primary' ? '#fff' : C.magenta} /> : <Text style={[s.btnText, kind !== 'primary' && { color: kind === 'plain' ? C.soft : C.magenta }]}>{title}</Text>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={off} style={({ pressed }) => [{ opacity: off ? 0.5 : pressed ? 0.85 : 1 }]}>
      {kind === 'primary' ? (
        <LinearGradient colors={[C.magenta, C.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>{inner}</LinearGradient>
      ) : (
        <View style={[s.btn, kind === 'ghost' && { borderWidth: 2, borderColor: C.line }]}>{inner}</View>
      )}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor="#b49ab7" style={s.input} accessibilityLabel={label} {...p} />
    </View>
  );
}

export function Title({ children, center }: { children: ReactNode; center?: boolean }) {
  return <Text style={[s.title, center && { textAlign: 'center' }]}>{children}</Text>;
}
export function Fine({ children, center = true }: { children: ReactNode; center?: boolean }) {
  return <Text style={[s.fine, !center && { textAlign: 'left' }]}>{children}</Text>;
}

/** Colored square used when someone has no photo or dance video yet. */
export function Swatch({ colors, children, style }: { colors: readonly [string, string]; children?: ReactNode; style?: ViewStyle }) {
  return <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>{children}</LinearGradient>;
}

export const s = StyleSheet.create({
  logo: { fontWeight: '800', color: C.magenta, letterSpacing: 0.5 },
  tag: { color: C.magenta, fontWeight: '700', fontSize: 14, marginTop: 4 },
  tag2: { color: C.soft, fontStyle: 'italic', fontSize: 14, marginTop: 2 },
  btn: { minHeight: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  label: { fontWeight: '700', fontSize: 14, color: C.ink },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 16, color: C.ink },
  title: { fontSize: 30, fontWeight: '800', color: C.ink },
  fine: { fontSize: 13, color: C.soft, textAlign: 'center', lineHeight: 18 },
});
