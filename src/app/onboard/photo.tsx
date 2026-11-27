import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Text } from 'react-native';
import { Btn, Screen, Swatch, Title } from '../../components/ui';
import { draft } from '../../lib/session';
import { C } from '../../lib/theme';

export async function pickImage(fromCamera: boolean) {
  if (fromCamera) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) { Alert.alert('Camera access is off', 'Allow camera access for Cruiseport in Settings, or choose a photo instead.'); return null; }
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
  const r = fromCamera ? await ImagePicker.launchCameraAsync({ ...opts, cameraType: ImagePicker.CameraType.front }) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? null : r.assets[0].uri;
}

/** "Add a photo" sheet (wireframe 9): Take photo / Choose from library / Cancel */
export function photoSheet(onPick: (uri: string) => void) {
  const go = async (cam: boolean) => { const u = await pickImage(cam); if (u) onPick(u); };
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Take a photo', 'Choose from library', 'Cancel'], cancelButtonIndex: 2, title: 'Add a photo' }, (i) => { if (i === 0) go(true); if (i === 1) go(false); });
  } else {
    Alert.alert('Add a photo', undefined, [{ text: 'Take a photo', onPress: () => go(true) }, { text: 'Choose from library', onPress: () => go(false) }, { text: 'Cancel', style: 'cancel' }]);
  }
}

export default function Photo() {
  const [uri, setUri] = useState(draft.photoUri);
  return (
    <Screen>
      <Title center>Let’s start your profile!</Title>
      <Text style={{ textAlign: 'center', color: C.ink }}>Please add a face picture.</Text>
      {uri ? <Image source={{ uri }} style={{ width: 170, height: 170, borderRadius: 85, alignSelf: 'center', borderWidth: 4, borderColor: C.magenta }} />
           : <Swatch colors={[C.magenta, C.purple]} style={{ width: 170, height: 170, borderRadius: 85, alignSelf: 'center' }}><Text style={{ color: '#fff', fontSize: 60 }}>+</Text></Swatch>}
      <Btn title={uri ? 'Change photo' : 'Add a photo'} kind="ghost" onPress={() => photoSheet((u) => { draft.photoUri = u; setUri(u); })} />
      <Btn title="Continue" onPress={() => { if (!uri) { Alert.alert('Please add a face picture.'); return; } router.push('/onboard/video'); }} />
    </Screen>
  );
}
