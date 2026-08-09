-- The original profiles RLS only covered select/update, on the assumption
-- every user would get a row via the on_auth_user_created trigger. Users who
-- signed up before that trigger existed have no profile row, so the
-- profile form's upsert() falls through to an INSERT — which had no policy
-- permitting it, causing "new row violates row-level security policy".
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);
