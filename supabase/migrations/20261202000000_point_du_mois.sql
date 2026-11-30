-- Phase 4 : point du mois (versements saisis à la main) et rappel mensuel par e-mail.
-- À exécuter une fois dans Supabase > SQL Editor (voir docs/SETUP.md, section 9).
-- Ré-exécutable sans erreur.

-- Réglages : jour du rappel et activation des e-mails.
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  reminder_day smallint not null default 5 check (reminder_day between 1 and 28),
  email_enabled boolean not null default true,
  -- Premier jour du dernier mois où le rappel est parti (évite les doublons).
  last_reminder_month date,
  updated_at timestamptz not null default now()
);

-- Point du mois : une ligne par mois et par plateforme.
create table if not exists public.checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  platform_id text not null,
  planned numeric(12, 2) not null,
  status text not null check (status in ('fait', 'probleme', 'saute')),
  -- Montant réellement déposé ce mois-ci, versement exceptionnel compris.
  deposited numeric(12, 2) not null default 0,
  -- Valeur affichée par la plateforme, si tu la saisis.
  reported_value numeric(12, 2),
  updated_at timestamptz not null default now(),
  primary key (user_id, month, platform_id)
);

alter table public.settings enable row level security;
alter table public.checkins enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'settings' and policyname = 'settings_owner') then
    create policy settings_owner on public.settings
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'checkins' and policyname = 'checkins_owner') then
    create policy checkins_owner on public.checkins
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, insert, update, delete on public.settings, public.checkins to authenticated;

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();
drop trigger if exists checkins_touch on public.checkins;
create trigger checkins_touch before update on public.checkins
  for each row execute function public.touch_updated_at();

-- Dès qu'un plan est validé, le rappel mensuel est activé avec les réglages par défaut.
create or replace function public.ensure_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.settings (user_id) values (new.user_id) on conflict (user_id) do nothing;
  return new;
end $$;
revoke all on function public.ensure_settings() from public, anon, authenticated;

drop trigger if exists plans_ensure_settings on public.plans;
create trigger plans_ensure_settings after insert on public.plans
  for each row execute function public.ensure_settings();

-- Pour un plan déjà validé avant cette migration.
insert into public.settings (user_id) select distinct user_id from public.plans on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Rappel par e-mail, envoyé par la base elle-même (gratuit) :
-- pg_cron lance la fonction chaque matin, pg_net appelle l'API de Resend.
-- La clé Resend est rangée dans le coffre de Supabase (Vault), jamais dans le code.
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.send_monthly_reminders(force boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  paris_today date := (now() at time zone 'Europe/Paris')::date;
  this_month date := date_trunc('month', paris_today)::date;
  api_key text;
  sent integer := 0;
  r record;
  monthly text;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  if api_key is null then
    if force then
      raise exception 'Clé Resend absente du coffre : lance select vault.create_secret(''re_…'', ''resend_api_key'');';
    end if;
    return 0;
  end if;
  if force and not exists (select 1 from public.settings where email_enabled) then
    raise exception 'Aucun réglage de rappel actif : ouvre l''écran « Point du mois » de l''app, puis relance le test.';
  end if;

  for r in
    select s.user_id, u.email
    from public.settings s
    join auth.users u on u.id = s.user_id
    where s.email_enabled
      and (force or (
        extract(day from paris_today) = s.reminder_day
        and (s.last_reminder_month is null or s.last_reminder_month < this_month)
      ))
  loop
    select to_char((p.allocation ->> 'monthly')::numeric, 'FM999G999') into monthly
    from public.plans p where p.user_id = r.user_id order by p.created_at desc limit 1;

    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'from', 'Fin <fin@abdennour.tech>',
        'to', jsonb_build_array(r.email),
        'subject', 'Ton point du mois : 2 minutes',
        'html',
          '<div style="font-family:system-ui,-apple-system,sans-serif;font-size:16px;line-height:1.5;color:#1c1917;max-width:480px">'
          || '<p>Bonjour,</p>'
          || '<p>C''est le moment de ton point du mois'
          || coalesce(' : ' || monthly || ' € à verser selon ton plan', '')
          || '. Coche ce qui s''est bien passé et note les montants réellement déposés.</p>'
          || '<p><a href="https://fin.abdennour.tech/point" style="display:inline-block;background:#1f4e79;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:600">Faire mon point du mois</a></p>'
          || '<p style="color:#78716c;font-size:13px">Tu peux changer le jour de ce rappel ou le couper depuis l''écran « Point du mois ».</p>'
          || '</div>'
      )
    );
    update public.settings set last_reminder_month = this_month where user_id = r.user_id;
    sent := sent + 1;
  end loop;
  return sent;
end $$;

-- Seuls la tâche planifiée et toi (depuis le SQL Editor) peuvent lancer l'envoi.
revoke all on function public.send_monthly_reminders(boolean) from public, anon, authenticated;

-- Chaque jour à 7 h UTC (8 h ou 9 h à Paris) : envoie le rappel à qui l'a prévu ce jour-là.
select cron.unschedule(jobid) from cron.job where jobname = 'point-du-mois';
select cron.schedule('point-du-mois', '0 7 * * *', 'select public.send_monthly_reminders()');
