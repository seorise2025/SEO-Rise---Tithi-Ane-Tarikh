-- Runs on Supabase or any Postgres 15+ that has auth.users and auth.uid(). Safe to run again.
begin;

-- 1. The knowledge: sources, methods, rules and calculated dates. Anyone may read, nobody may write through the API.
create table if not exists sources (
  id text primary key, role text not null check (role in ('calc','text')), name_en text not null, name_gu text not null,
  author text not null, url text not null, licence text not null, about_en text not null, about_gu text not null);
create table if not exists methods (
  id text primary key, name_en text not null, name_gu text not null, how_en text not null, how_gu text not null);
create table if not exists method_sources (
  method_id text references methods on delete cascade, source_id text references sources on delete restrict, primary key (method_id, source_id));
create table if not exists occasion_rules (
  id text not null, version text not null, name_en text not null, name_gu text not null, rule jsonb not null,
  reviewed_by text, reviewed_on date, primary key (id, version));
create table if not exists cities (
  id int generated always as identity primary key, name_en text not null unique, name_gu text not null,
  lat double precision not null, lon double precision not null, tz text not null);
create table if not exists panchang_days (
  city_id int references cities on delete cascade, day date not null, version text not null,
  tithi smallint not null check (tithi between 0 and 29), month smallint not null check (month between 0 and 11), adhik boolean not null,
  nakshatra smallint not null check (nakshatra between 0 and 26), sunrise timestamptz not null, sunset timestamptz not null, moonrise timestamptz,
  detail jsonb not null, primary key (city_id, day));
create table if not exists festival_days (
  city_id int references cities on delete cascade, day date not null, festival_id text not null, version text not null,
  name_en text not null, name_gu text not null, kind text not null, primary key (city_id, day, festival_id, name_en));
create index if not exists festival_days_by_day on festival_days (city_id, day);
create table if not exists muhurat_days (
  city_id int references cities on delete cascade, occasion_id text not null, day date not null, version text not null,
  windows jsonb not null, strong boolean not null, waits_for text, primary key (city_id, occasion_id, day));

-- 2. Plans and use
create table if not exists plans (
  id text primary key, name text not null, ai_questions_per_month int not null check (ai_questions_per_month >= 0));
insert into plans values ('free', 'Free', 10), ('plus', 'Plus', 150) on conflict (id) do nothing;
create table if not exists subscriptions (
  user_id uuid primary key references auth.users on delete cascade, plan_id text not null references plans,
  provider text not null, provider_ref text not null, paid_until timestamptz not null, unique (provider, provider_ref));
create table if not exists ai_usage (
  user_id uuid references auth.users on delete cascade, month date not null, used int not null default 0, primary key (user_id, month));
-- no text and no user here, so cost history can outlive an account
create table if not exists ai_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(), model text not null,
  input_tokens int not null, cached_tokens int not null, output_tokens int not null, tools text[] not null, outcome text not null);
create index if not exists ai_log_at on ai_log (at);

-- 3. Family data. Private to each person.
create table if not exists family_dates (
  user_id uuid not null references auth.users on delete cascade, id text not null check (id ~ '^[a-z0-9]{1,40}$'),
  name text not null check (char_length(name) between 1 and 60), kind text not null check (kind in ('birthday','anniv','shradh')),
  day date not null check (day between '1900-01-01' and '2099-12-31'), at_time time, created_at timestamptz not null default now(), primary key (user_id, id));
create table if not exists chats (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now());
create index if not exists chats_by_user on chats (user_id, created_at desc);
create table if not exists chat_messages (
  id bigint generated always as identity primary key, chat_id uuid not null references chats on delete cascade,
  role text not null check (role in ('user','assistant')), body text not null, at timestamptz not null default now());
create index if not exists chat_messages_by_chat on chat_messages (chat_id, id);

-- 4. Who may see what
do $$ declare t text; begin
  foreach t in array array['sources','methods','method_sources','occasion_rules','cities','panchang_days','festival_days','muhurat_days','plans','subscriptions','ai_usage','ai_log','family_dates','chats','chat_messages'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
  foreach t in array array['sources','methods','method_sources','occasion_rules','cities','panchang_days','festival_days','muhurat_days','plans'] loop
    execute format('grant select on %I to anon, authenticated', t);
    execute format('drop policy if exists read_all on %I', t);
    execute format('create policy read_all on %I for select using (true)', t);
  end loop;
end $$;
grant select, insert, update, delete on family_dates to authenticated;
drop policy if exists own on family_dates;
create policy own on family_dates for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select on subscriptions, ai_usage, chats, chat_messages to authenticated;
drop policy if exists own on subscriptions; create policy own on subscriptions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own on ai_usage; create policy own on ai_usage for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own on chats; create policy own on chats for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own on chat_messages; create policy own on chat_messages for select to authenticated using (exists (select 1 from chats c where c.id = chat_id and c.user_id = (select auth.uid())));

-- 5. Counting AI questions. One statement, so two taps at once cannot pass the limit.
create or replace function ai_limit(u uuid) returns int language sql stable set search_path = public as $$
  select ai_questions_per_month from plans where id = coalesce((select plan_id from subscriptions where user_id = u and paid_until > now()), 'free') $$;
create or replace function ai_take(u uuid) returns boolean language sql set search_path = public as $$
  with x as (insert into ai_usage as a (user_id, month, used) select u, date_trunc('month', now() at time zone 'utc')::date, 1 where ai_limit(u) > 0
    on conflict (user_id, month) do update set used = a.used + 1 where a.used < ai_limit(u) returning 1) select exists (select 1 from x) $$;
create or replace function ai_give_back(u uuid) returns void language sql set search_path = public as $$
  update ai_usage set used = greatest(used - 1, 0) where user_id = u and month = date_trunc('month', now() at time zone 'utc')::date $$;
revoke all on function ai_limit(uuid), ai_take(uuid), ai_give_back(uuid) from public, anon, authenticated;

-- 6. Messages from the website's contact form. Nobody can read them through the API; the owner reads them in Supabase.
create table if not exists enquiries (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80), email text not null check (char_length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  topic text not null check (topic in ('question','mistake','business','other')), message text not null check (char_length(message) between 5 and 3000),
  lang text not null check (lang in ('en','gu')), done boolean not null default false);
create index if not exists enquiries_at on enquiries (at);
alter table enquiries enable row level security;
revoke all on enquiries from anon, authenticated;
-- The only way in. It limits how much can be sent, so the form cannot be used to fill the database.
create or replace function send_enquiry(name text, email text, topic text, message text, lang text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(7701);
  if (select count(*) from public.enquiries e where e.at > now() - interval '1 day' and lower(e.email) = lower(trim(send_enquiry.email))) >= 3
    or (select count(*) from public.enquiries e where e.at > now() - interval '1 day') >= 200 then return 'slow_down'; end if;
  insert into public.enquiries (name, email, topic, message, lang) values (trim(send_enquiry.name), trim(send_enquiry.email), send_enquiry.topic, trim(send_enquiry.message), send_enquiry.lang);
  return 'ok';
end $$;
revoke all on function send_enquiry(text, text, text, text, text) from public;
grant execute on function send_enquiry(text, text, text, text, text) to anon, authenticated;

-- 7. A signed in person can delete their own account, and can save at most 300 family dates.
create or replace function delete_me() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = auth.uid() $$;
revoke all on function delete_me() from public, anon;
grant execute on function delete_me() to authenticated;
create or replace function family_cap() returns trigger language plpgsql set search_path = '' as $$
begin if (select count(*) from public.family_dates f where f.user_id = new.user_id and f.id <> new.id) >= 300 then raise exception 'too_many'; end if; return new; end $$;
drop trigger if exists family_cap on family_dates;
create trigger family_cap before insert on family_dates for each row execute function family_cap();
commit;
