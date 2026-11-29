-- Lets a signed-in user permanently delete their own account (required by Apple's App Store rules).
-- Their workspace row is removed automatically (it cascades from auth.users).
-- The app deletes their uploaded files first, then calls this.
-- Paste into Supabase > SQL Editor > New query, then Run. Safe to run more than once.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
