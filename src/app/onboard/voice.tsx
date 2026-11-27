import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Text } from 'react-native';
import { Btn, Fine, Screen, Swatch, Title } from '../../components/ui';
import { draft } from '../../lib/session';
import { C } from '../../lib/theme';

const MAX_MS = 15000;
const PRESET = { ...RecordingPresets.HIGH_QUALITY, bitRate: 64000, sampleRate: 44100, numberOfChannels: 1 };

/** Records a voice greeting with the phone's microphone (up to 15 seconds). */
export function useVoiceRecorder(onDone: (uri: string) => void) {
  const rec = useAudioRecorder(PRESET);
  const st = useAudioRecorderState(rec, 200);
  useEffect(() => { if (st.isRecording && st.durationMillis >= MAX_MS) stop(); }, [st.durationMillis]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    const p = await AudioModule.requestRecordingPermissionsAsync();
    if (!p.granted) {
      Alert.alert('Microphone access is off', 'Allow microphone access for Cruiseport in Settings to record your greeting.', [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]);
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await rec.prepareToRecordAsync();
    rec.record();
  };
  async function stop() {
    await rec.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (rec.uri) onDone(rec.uri);
  }
  return { recording: st.isRecording, secondsLeft: Math.max(0, Math.ceil((MAX_MS - st.durationMillis) / 1000)), start, stop };
}

export default function Voice() {
  const [uri, setUri] = useState(draft.voiceUri);
  const player = useAudioPlayer(uri ?? null);
  const v = useVoiceRecorder((u) => { draft.voiceUri = u; setUri(u); });
  return (
    <Screen>
      <Swatch colors={[C.magenta, C.purple]} style={{ width: 150, height: 150, borderRadius: 75, alignSelf: 'center' }}>
        <Text style={{ fontSize: 60 }}>🎙</Text>
      </Swatch>
      <Title center>Now add a voice greeting!</Title>
      <Text style={{ textAlign: 'center', color: C.ink }}>Say hi in 15 seconds or less so people can hear your voice.</Text>
      <Btn title={v.recording ? `■ Stop recording (${v.secondsLeft}s)` : uri ? '🎙 Record again' : '🎙 Record with microphone'} onPress={v.recording ? v.stop : v.start} />
      {uri && !v.recording && <Btn title="▶ Play my greeting" kind="ghost" onPress={() => { player.seekTo(0); player.play(); }} />}
      <Btn title="Continue" kind={uri ? 'primary' : 'plain'} disabled={v.recording} onPress={() => router.push('/onboard/profile')} />
      <Fine>You can skip this and add it later from your profile.</Fine>
    </Screen>
  );
}
