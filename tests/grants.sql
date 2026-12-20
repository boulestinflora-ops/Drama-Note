-- Supabase donne par défaut tous les droits de table à anon et authenticated : la RLS fait la garde.
grant all on all tables in schema public to anon, authenticated;
revoke all on public.join_attempts, public.recovery_keys, public.recover_attempts from anon, authenticated;
