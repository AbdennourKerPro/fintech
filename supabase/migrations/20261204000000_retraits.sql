-- Phase 6 : retraits.
-- À exécuter une fois dans Supabase > SQL Editor (voir docs/SETUP.md, section 11).
-- Ré-exécutable sans erreur. Nécessite les migrations 20261202000000 et 20261203000000.

-- Retraits faits : montant brut demandé, valeur juste avant, et part de gains (le reste est du capital rendu).
create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform_id text not null,
  done_on date not null,
  amount numeric(12, 2) not null check (amount > 0),
  value_before numeric(12, 2) not null check (value_before > 0),
  gain_part numeric(12, 2) not null check (gain_part >= 0),
  created_at timestamptz not null default now()
);
create index if not exists withdrawals_user_done on public.withdrawals (user_id, done_on);

alter table public.withdrawals enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'withdrawals' and policyname = 'withdrawals_owner') then
    create policy withdrawals_owner on public.withdrawals
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, insert, update, delete on public.withdrawals to authenticated;

-- Prochaine échéance de retrait, comptée depuis le premier versement sur le compte de retrait.
-- Un retrait fait jusqu'à 30 jours avant l'échéance compte pour elle. Même règle que src/domain/withdrawals.ts.
create or replace function public.next_withdrawal_on(rhythm text, fixed_date date, start date, last_out date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  every integer;
  m integer;
  due date;
begin
  if rhythm = 'date' then
    if fixed_date is null or (last_out is not null and last_out >= fixed_date - 30) then
      return null;
    end if;
    return fixed_date;
  end if;
  every := case rhythm when '1an' then 12 when '2ans' then 24 when '3ans' then 36 when '5ans' then 60 else null end;
  if every is null or start is null then
    return null;
  end if;
  m := every;
  loop
    due := (start + make_interval(months => m))::date;
    if last_out is null or last_out < due - 30 then
      return due;
    end if;
    m := m + every;
  end loop;
end $$;

-- Le rappel du mois signale aussi un retrait à faire.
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
  start date;
  last_review date;
  review_due boolean;
  src_platform text;
  src_funded date;
  rhythm text;
  fixed_date date;
  last_out date;
  out_due boolean;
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

    select min(a.funded_on) into start from public.accounts a
    where a.user_id = r.user_id and a.status = 'alimente' and a.funded_on is not null;
    select max(v.done_on) into last_review from public.reviews v where v.user_id = r.user_id;
    review_due := start is not null and public.next_review_on(start, last_review) <= paris_today;

    -- Compte de retrait : l'assurance-vie si elle est alimentée, sinon le PEA.
    select a.platform_id, a.funded_on into src_platform, src_funded from public.accounts a
    where a.user_id = r.user_id and a.status = 'alimente' and a.funded_on is not null
    order by (a.platform_id like '%_pea'), a.funded_on limit 1;
    select pr.answers ->> 'rhythm', nullif(pr.answers ->> 'withdrawalDate', '')::date into rhythm, fixed_date
    from public.profiles pr where pr.user_id = r.user_id;
    last_out := null;
    if src_platform is not null then
      select max(w.done_on) into last_out from public.withdrawals w
      where w.user_id = r.user_id and w.platform_id = src_platform;
    end if;
    out_due := src_funded is not null
      and coalesce(public.next_withdrawal_on(rhythm, fixed_date, src_funded, last_out) <= paris_today, false);

    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'from', 'Fin <fin@abdennour.tech>',
        'to', jsonb_build_array(r.email),
        'subject', case
          when out_due then 'Ton point du mois et ton retrait'
          when review_due then 'Ton point du mois et ton bilan'
          else 'Ton point du mois : 2 minutes' end,
        'html',
          '<div style="font-family:system-ui,-apple-system,sans-serif;font-size:16px;line-height:1.5;color:#1c1917;max-width:480px">'
          || '<p>Bonjour,</p>'
          || '<p>C''est le moment de ton point du mois'
          || coalesce(' : ' || monthly || ' € à verser selon ton plan', '')
          || '. Coche ce qui s''est bien passé et note les montants réellement déposés.</p>'
          || '<p><a href="https://fin.abdennour.tech/point" style="display:inline-block;background:#1f4e79;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:600">Faire mon point du mois</a></p>'
          || case when out_due then
               '<p>C''est aussi le moment de ton <strong>retrait</strong> : l''app calcule les gains à retirer et l''impôt, puis te guide sur la plateforme.</p>'
               || '<p><a href="https://fin.abdennour.tech/retrait" style="color:#1f4e79;font-weight:600">Préparer mon retrait</a></p>'
             else '' end
          || case when review_due then
               '<p>C''est aussi l''heure de ton <strong>bilan</strong> : 10 minutes pour voir où tu en es, comparer au Livret A et vérifier que le plan te va toujours.</p>'
               || '<p><a href="https://fin.abdennour.tech/bilan" style="color:#1f4e79;font-weight:600">Faire mon bilan</a></p>'
             else '' end
          || '<p style="color:#78716c;font-size:13px">Tu peux changer le jour de ce rappel ou le couper depuis l''écran « Point du mois ».</p>'
          || '</div>'
      )
    );
    update public.settings set last_reminder_month = this_month where user_id = r.user_id;
    sent := sent + 1;
  end loop;
  return sent;
end $$;

revoke all on function public.send_monthly_reminders(boolean) from public, anon, authenticated;
