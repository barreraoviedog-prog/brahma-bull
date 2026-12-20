-- Private bucket for body photos (phase 5). Path: {household}/{profile}/{yyyy-mm-dd}/{front|side|back}.jpg
-- Never public: the app reads through signed URLs of at most 5 minutes (createSignedUrl(path, 300)).
insert into storage.buckets (id, name, public) values ('body-photos', 'body-photos', false) on conflict (id) do update set public = false;

create policy "body-photos read own household" on storage.objects for select to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos insert own household" on storage.objects for insert to authenticated
  with check (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos update own household" on storage.objects for update to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos delete own household" on storage.objects for delete to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
