export type SocialKey = 'ig' | 'fb' | 'tt' | 'sc';

export const SOCIALS: { k: SocialKey; label: string; name: string; url: (h: string) => string }[] = [
  { k: 'ig', label: 'Connect your Instagram', name: 'Instagram', url: (h) => `https://www.instagram.com/${h}/` },
  { k: 'fb', label: 'Connect your Facebook', name: 'Facebook', url: (h) => (/^id\.\d+$/.test(h) ? `https://www.facebook.com/profile.php?id=${h.slice(3)}` : `https://www.facebook.com/${h}`) },
  { k: 'tt', label: 'Connect to TikTok', name: 'TikTok', url: (h) => `https://www.tiktok.com/@${h}` },
  { k: 'sc', label: 'Connect to Snapchat', name: 'Snapchat', url: (h) => `https://www.snapchat.com/add/${h}` },
];

export const okHandle = (h: string) => /^[A-Za-z0-9._-]{1,30}$/.test(h);

/** Accepts "@name", "name", or a pasted profile link and returns the username. */
export function handleOf(v: string) {
  v = v.trim();
  const pid = v.match(/facebook\.com\/profile\.php\?(?:.*&)?id=(\d{3,20})/i);
  if (pid) return 'id.' + pid[1];
  const m = v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|facebook\.com|tiktok\.com|snapchat\.com)\/(?:add\/)?@?([^/?#]+)/i);
  if (m) v = m[1];
  return v.replace(/^@/, '');
}
