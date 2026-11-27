import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, Session } from '@supabase/supabase-js';
import { File } from 'expo-file-system';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** False until ClubBooks adds the Supabase project URL and key (see README). */
export const configured = /^https:\/\/.+\.supabase\.co$/.test(url) && anonKey.length > 20;

export const supabase = createClient(configured ? url : 'https://placeholder.supabase.co', configured ? anonKey : 'placeholder-key-placeholder', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Keep the session fresh only while the app is open
AppState.addEventListener('change', (s) => {
  if (s === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export type Gender = 'm' | 'w';
export type Profile = {
  id: string; name: string; age: number; gender: Gender; city: string; bio: string; job: string; edu: string; tags: string;
  photo_path: string | null; video_path: string | null; voice_path: string | null;
  socials: Partial<Record<'ig' | 'fb' | 'tt' | 'sc', string>>;
  is_public: boolean; min_age: number; max_age: number;
};

export const mediaUrl = (bucket: 'photos' | 'videos' | 'voices', path?: string | null) =>
  path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;

/** Upload a local file (photo / dance video / voice greeting) into the member's own folder. */
export async function uploadMedia(bucket: 'photos' | 'videos' | 'voices', userId: string, uri: string, contentType: string, ext: string) {
  const bytes = await new File(uri).bytes();
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType, upsert: true });
  if (error) throw error;
  return path;
}

export async function currentSession(): Promise<Session | null> {
  if (!configured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}
