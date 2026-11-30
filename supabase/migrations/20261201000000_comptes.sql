-- Phase 3 : suivi de l'ouverture des comptes, une ligne par plateforme.
-- À exécuter une fois dans Supabase > SQL Editor (voir docs/SETUP.md, section 8).
-- Ré-exécutable sans erreur.

create table if not exists public.accounts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform_id text not null,
  status text not null default 'a_ouvrir'
    check (status in ('a_ouvrir', 'en_cours', 'en_attente', 'ouvert', 'alimente')),
  -- Identifiants des étapes du guide déjà cochées.
  done_steps text[] not null default '{}',
  submitted_at timestamptz,
  opened_on date,
  -- Date du premier versement : pour un PEA, elle lance le compteur des 5 ans.
  funded_on date,
  first_deposit numeric(12, 2),
  updated_at timestamptz not null default now(),
  primary key (user_id, platform_id)
);

alter table public.accounts enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'accounts' and policyname = 'accounts_owner') then
    create policy accounts_owner on public.accounts
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, insert, update, delete on public.accounts to authenticated;

drop trigger if exists accounts_touch on public.accounts;
create trigger accounts_touch before update on public.accounts
  for each row execute function public.touch_updated_at();
