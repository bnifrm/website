-- Für das simulierte Fachgespräch. Einmal in Supabase im SQL Editor ausführen, noch einmal schadet nicht.

/* ---------- Tagesgrenzen ---------- */
create table if not exists public.fg_zaehler (
  tag date not null,
  art text not null,              -- z. B. gespraech, frage, pruefen
  wer text not null,              -- täglich wechselnder Prüfwert, nie die IP-Adresse
  anzahl int not null default 0,
  primary key (tag, art, wer)
);
-- Ohne Regeln (Policies) kommt niemand von außen an die Tabelle.
alter table public.fg_zaehler enable row level security;
revoke all on public.fg_zaehler from anon, authenticated;

-- p_plus: 1 zählt, 0 schaut nur nach, -1 nimmt zurück, wenn die KI ausgefallen ist.
-- Der Notentest (muster...) hat eine feste Obergrenze. Neu erlauben: delete from public.fg_zaehler where art like 'muster%';
create or replace function public.fg_zaehle(p_art text, p_wer text, p_person int, p_gesamt int, p_plus int)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  heute date := (now() at time zone 'utc')::date;
  fest date := date '2000-01-01';
  t date := case when p_art like 'muster%' then fest else heute end;
  eigene int;
  alle int;
begin
  -- Gleichzeitige Anfragen nacheinander zählen, damit niemand am Limit vorbeikommt.
  perform pg_advisory_xact_lock(727402);
  delete from public.fg_zaehler where tag < heute and tag <> fest;
  select coalesce(sum(anzahl) filter (where wer = p_wer), 0), coalesce(sum(anzahl), 0) into eigene, alle
    from public.fg_zaehler where tag = t and art = p_art;
  if p_plus >= 0 and eigene + p_plus > p_person - (case when p_plus = 0 then 1 else 0 end) then
    return json_build_object('ok', false, 'grund', 'person');
  end if;
  if p_plus >= 0 and alle + p_plus > p_gesamt - (case when p_plus = 0 then 1 else 0 end) then
    return json_build_object('ok', false, 'grund', 'gesamt');
  end if;
  if p_plus <> 0 then
    insert into public.fg_zaehler as z (tag, art, wer, anzahl) values (t, p_art, p_wer, greatest(p_plus, 0))
    on conflict (tag, art, wer) do update set anzahl = greatest(0, z.anzahl + p_plus);
  end if;
  return json_build_object('ok', true, 'uebrig', least(p_person - eigene, p_gesamt - alle) - p_plus);
end;
$$;
revoke execute on function public.fg_zaehle(text, text, int, int, int) from public, anon, authenticated;
grant execute on function public.fg_zaehle(text, text, int, int, int) to service_role;

/* ---------- Lerncode ---------- */
-- Der Lernstand kommt schon verschlüsselt an. Lesen kann ihn nur, wer den Lerncode hat, der steht hier nirgends.
create table if not exists public.fg_lernstand (
  kennung text primary key,       -- Prüfwert des Lerncodes
  nr int not null default 1,      -- zählt bei jedem Speichern hoch
  daten text not null,
  geaendert timestamptz not null default now()
);
alter table public.fg_lernstand enable row level security;
revoke all on public.fg_lernstand from anon, authenticated;

-- p_nr: Stand, auf dem die Änderung beruht. 0 legt einen neuen an. Hat ein anderes Gerät inzwischen gespeichert, kommt grund "neuer".
create or replace function public.fg_stand_schreibe(p_kennung text, p_nr int, p_daten text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if p_nr = 0 then
    delete from public.fg_lernstand where geaendert < now() - interval '18 months';
    if (select count(*) from public.fg_lernstand) >= 1000 then
      return json_build_object('ok', false, 'grund', 'voll');
    end if;
    insert into public.fg_lernstand (kennung, daten) values (p_kennung, p_daten) on conflict do nothing returning nr into n;
    if n is null then return json_build_object('ok', false, 'grund', 'neuer'); end if;
    return json_build_object('ok', true, 'nr', n);
  end if;
  update public.fg_lernstand set daten = p_daten, nr = nr + 1, geaendert = now()
    where kennung = p_kennung and nr = p_nr returning nr into n;
  if n is not null then return json_build_object('ok', true, 'nr', n); end if;
  if exists (select 1 from public.fg_lernstand where kennung = p_kennung) then
    return json_build_object('ok', false, 'grund', 'neuer');
  end if;
  return json_build_object('ok', false, 'grund', 'fehlt');
end;
$$;
revoke execute on function public.fg_stand_schreibe(text, int, text) from public, anon, authenticated;
grant execute on function public.fg_stand_schreibe(text, int, text) to service_role;

create or replace function public.fg_stand_lese(p_kennung text)
returns json
language sql
security definer
set search_path = ''
as $$
  select json_build_object('nr', nr, 'daten', daten) from public.fg_lernstand where kennung = p_kennung;
$$;
revoke execute on function public.fg_stand_lese(text) from public, anon, authenticated;
grant execute on function public.fg_stand_lese(text) to service_role;

create or replace function public.fg_stand_loesche(p_kennung text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.fg_lernstand where kennung = p_kennung;
$$;
revoke execute on function public.fg_stand_loesche(text) from public, anon, authenticated;
grant execute on function public.fg_stand_loesche(text) to service_role;

-- Damit die neuen Funktionen sofort erreichbar sind.
notify pgrst, 'reload schema';
