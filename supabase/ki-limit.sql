-- Tageslimit für die KI-Prüfung. Einmal in Supabase im SQL Editor ausführen.
create table if not exists public.ki_nutzung (
  tag date not null,
  wer text not null,
  anzahl int not null default 0,
  primary key (tag, wer)
);
-- Ohne Regeln (Policies) kommt niemand von außen an die Tabelle.
alter table public.ki_nutzung enable row level security;
revoke all on public.ki_nutzung from anon, authenticated;

create or replace function public.ki_zaehle(p_wer text, p_person int, p_gesamt int)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  heute date := (now() at time zone 'utc')::date;
begin
  -- Gleichzeitige Anfragen nacheinander zählen, damit niemand am Limit vorbeikommt.
  perform pg_advisory_xact_lock(727401);
  delete from public.ki_nutzung where tag < heute;
  if coalesce((select anzahl from public.ki_nutzung where tag = heute and wer = p_wer), 0) >= p_person then
    return 'person';
  end if;
  if coalesce((select sum(anzahl) from public.ki_nutzung where tag = heute), 0) >= p_gesamt then
    return 'gesamt';
  end if;
  insert into public.ki_nutzung as n (tag, wer, anzahl) values (heute, p_wer, 1)
  on conflict (tag, wer) do update set anzahl = n.anzahl + 1;
  return 'ok';
end;
$$;
revoke execute on function public.ki_zaehle(text, int, int) from public, anon, authenticated;
grant execute on function public.ki_zaehle(text, int, int) to service_role;
