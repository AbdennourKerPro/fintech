-- Phase 2a : profil investisseur, historique des versions et plan (répartition entre enveloppes).
-- À exécuter une fois dans Supabase > SQL Editor (voir docs/SETUP.md, section « Phase 2 »).
-- Ré-exécutable sans erreur : chaque objet est créé seulement s'il n'existe pas.

-- Profil en cours (une ligne par utilisateur). Les réponses sont stockées en JSON,
-- validées par l'app (src/domain/profile.ts).
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  current_step smallint not null default 0,
  status text not null default 'draft' check (status in ('draft', 'validated')),
  validated_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Historique : une copie complète du profil à chaque validation.
create table if not exists public.profile_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  answers jsonb not null,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists profile_versions_user_created on public.profile_versions (user_id, created_at desc);

-- Plan : répartition du mensuel entre les poches, validée par l'utilisateur.
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_version_id uuid references public.profile_versions (id) on delete set null,
  allocation jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists plans_user_created on public.plans (user_id, created_at desc);

-- Sécurité : chaque ligne n'est visible et modifiable que par son propriétaire.
alter table public.profiles enable row level security;
alter table public.profile_versions enable row level security;
alter table public.plans enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'profiles_owner') then
    create policy profiles_owner on public.profiles
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'profile_versions' and policyname = 'profile_versions_owner') then
    create policy profile_versions_owner on public.profile_versions
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'plans' and policyname = 'plans_owner') then
    create policy plans_owner on public.plans
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, insert, update, delete on public.profiles, public.profile_versions, public.plans to authenticated;

-- Mise à jour automatique de updated_at.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
