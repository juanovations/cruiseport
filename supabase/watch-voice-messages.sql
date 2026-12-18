-- Cruiseport: voice messages in chats (Apple Watch and iPhone)
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- A message can carry a recorded voice clip; its text says "🎤 Voice message (0:07)".
alter table public.messages add column if not exists voice_path text;

-- Private bucket: clips live at <sender id>/<recipient id>/<clip>.m4a
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('voicemsgs', 'voicemsgs', false, 2097152, array['audio/mp4','audio/m4a','audio/x-m4a','audio/aac'])
on conflict (id) do nothing;

-- Only the sender can upload, and only into their own folder
create policy "send voice messages" on storage.objects for insert to authenticated
  with check (bucket_id = 'voicemsgs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Only the two people in the chat can listen
create policy "hear my voice messages" on storage.objects for select to authenticated
  using (bucket_id = 'voicemsgs' and auth.uid()::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
