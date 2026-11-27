import { AudioModule } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Text, View } from 'react-native';
import { Dancer } from '../../components/Dancer';
import { Btn, Fine, Screen, Swatch, Title } from '../../components/ui';
import { draft } from '../../lib/session';
import { C } from '../../lib/theme';

/** Record or choose a dance video. iOS trims it to 6 seconds and re-encodes it at medium quality (compressed). */
export async function pickVideo(fromCamera: boolean) {
  if (fromCamera) {
    const c = await ImagePicker.requestCameraPermissionsAsync();
    const m = await AudioModule.requestRecordingPermissionsAsync();
    if (!c.granted || !m.granted) { Alert.alert('Camera access is off', 'Allow camera and microphone access for Cruiseport in Settings, or choose a video instead.'); return null; }
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'], allowsEditing: true, videoMaxDuration: 6,
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_960x540,
  };
  const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled) return null;
  const a = r.assets[0];
  if (a.fileSize && a.fileSize > 20 * 1024 * 1024) { Alert.alert('That video is too large', 'Try a shorter clip (about 5 seconds).'); return null; }
  return a.uri;
}

export function videoSheet(onPick: (uri: string) => void) {
  const go = async (cam: boolean) => { const u = await pickVideo(cam); if (u) onPick(u); };
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Record a video', 'Choose from library', 'Cancel'], cancelButtonIndex: 2, title: 'Add your dance video' }, (i) => { if (i === 0) go(true); if (i === 1) go(false); });
  } else {
    Alert.alert('Add your dance video', undefined, [{ text: 'Record a video', onPress: () => go(true) }, { text: 'Choose from library', onPress: () => go(false) }, { text: 'Cancel', style: 'cancel' }]);
  }
}

export function DancePreview({ uri, woman, style }: { uri?: string | null; woman?: boolean; style: object }) {
  const player = useVideoPlayer(uri ?? null, (p) => { p.loop = true; p.muted = true; p.play(); });
  if (!uri) return <Swatch colors={woman ? C.womanDance : C.manDance} style={style}><Dancer woman={woman} /></Swatch>;
  return <View style={[style, { overflow: 'hidden', backgroundColor: '#000' }]}><VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} /></View>;
}

export default function Video() {
  const [uri, setUri] = useState(draft.videoUri);
  return (
    <Screen>
      <DancePreview uri={uri} style={{ width: 220, height: 300, borderRadius: 20, alignSelf: 'center' }} />
      <Title center>Now add your video!</Title>
      <Text style={{ textAlign: 'center', color: C.ink }}>Please add a 5-second, full-body dancing video.</Text>
      <Btn title={uri ? 'Change video' : 'Add a video'} onPress={() => videoSheet((u) => { draft.videoUri = u; setUri(u); })} />
      <Btn title="Continue" kind="ghost" onPress={() => router.push('/onboard/voice')} />
      <Fine>Videos are trimmed to 6 seconds and compressed before upload. You can skip this and add it later from your profile.</Fine>
    </Screen>
  );
}
