-- ALREADY APPLIED to MicroEarn (gtnrlxzpcjbzwvjqlifv).
alter table public.tasks add column voice_url text, add column briefing_text text;
insert into storage.buckets (id, name, public) values ('voice', 'voice', true);
create policy "public read voice" on storage.objects for select to anon, authenticated using (bucket_id = 'voice');
