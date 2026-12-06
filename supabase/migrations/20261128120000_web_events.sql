-- Anonymní měření chování na webu pro týdenní vyhodnocení marketingovým agentem.
-- Bez cookies a osobních údajů: session_id žije jen v sessionStorage jedné návštěvy,
-- anon_id (vb_id) se posílá jen se souhlasem s analytickými cookies.
-- Vkládá frontend (anon); čtení jen service role / funkce web_behavior_summary.

create table if not exists public.web_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text not null,
  anon_id text,
  event text not null,
  path text not null,
  product_id text,
  props jsonb not null default '{}'::jsonb,
  referrer_host text,
  utm_source text,
  utm_campaign text,
  device text
);

create index if not exists web_events_created_idx on public.web_events (created_at desc);
create index if not exists web_events_event_created_idx on public.web_events (event, created_at desc);
create index if not exists web_events_product_idx on public.web_events (product_id, created_at desc) where product_id is not null;
create index if not exists web_events_session_idx on public.web_events (session_id, created_at);

alter table public.web_events enable row level security;

drop policy if exists web_events_insert_anon on public.web_events;
create policy web_events_insert_anon
  on public.web_events
  for insert
  to anon, authenticated
  with check (
    event ~ '^[a-z_]{2,40}$'
    and length(session_id) between 8 and 64
    and length(path) <= 300
    and (product_id is null or length(product_id) <= 80)
    and pg_column_size(props) <= 2000
    and (anon_id is null or length(anon_id) <= 80)
    and (referrer_host is null or length(referrer_host) <= 120)
    and (utm_source is null or length(utm_source) <= 120)
    and (utm_campaign is null or length(utm_campaign) <= 120)
    and (device is null or device in ('mobile', 'tablet', 'desktop'))
  );

-- Souhrn za období pro agenta (a pro zadání marketingového agenta v adminu).
create or replace function public.web_behavior_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with ev as (
  select * from public.web_events where created_at >= p_from and created_at < p_to
),
sessions as (
  select session_id,
         min(created_at) as started,
         count(*) filter (where event = 'page_view') as views,
         bool_or(event = 'add_to_cart') as cart,
         bool_or(event = 'purchase') as bought,
         bool_or(event = 'trial_submit') as trial,
         (array_agg(device order by created_at))[1] as device,
         (array_agg(coalesce(utm_source, referrer_host, 'přímo') order by created_at))[1] as source,
         (array_agg(path order by created_at))[1] as landing
  from ev group by session_id
),
pages as (
  select path,
         count(*) filter (where event = 'page_view') as views,
         count(distinct session_id) filter (where event = 'page_view') as sessions,
         round(avg((props->>'ms')::numeric) filter (where event = 'page_leave') / 1000) as avg_sec,
         round(avg((props->>'scroll')::numeric) filter (where event = 'page_leave')) as avg_scroll
  from ev group by path
),
exits as (
  select path, count(*) as exits from (
    select distinct on (session_id) session_id, path from ev where event = 'page_view' order by session_id, created_at desc
  ) last_page group by path
),
products as (
  select product_id,
         count(distinct session_id) filter (where event = 'page_view' or event = 'view_content') as viewed,
         count(distinct session_id) filter (where event = 'preview_open') as preview,
         count(distinct session_id) filter (where event = 'add_to_cart') as cart,
         count(distinct session_id) filter (where event = 'purchase') as bought
  from ev where product_id is not null group by product_id
),
ctas as (
  select coalesce(props->>'label', props->>'href') as cta, path, count(*) as clicks
  from ev where event = 'click_cta' group by 1, 2
)
select jsonb_build_object(
  'from', p_from, 'to', p_to,
  'sessions', (select count(*) from sessions),
  'pageViews', (select count(*) from ev where event = 'page_view'),
  'bounceRate', (select round(100.0 * count(*) filter (where views <= 1) / nullif(count(*), 0), 1) from sessions),
  'cartSessions', (select count(*) filter (where cart) from sessions),
  'purchaseSessions', (select count(*) filter (where bought) from sessions),
  'trialSessions', (select count(*) filter (where trial) from sessions),
  'devices', (select jsonb_object_agg(coalesce(device, '?'), n) from (select device, count(*) n from sessions group by device) d),
  'sources', (select jsonb_agg(s) from (select source, count(*) as sessions, count(*) filter (where cart) as cart, count(*) filter (where bought) as bought from sessions group by source order by count(*) desc limit 15) s),
  'landings', (select jsonb_agg(l) from (select landing as path, count(*) as sessions, round(100.0 * count(*) filter (where views <= 1) / count(*), 1) as bounce from sessions group by landing order by count(*) desc limit 20) l),
  'pages', (select jsonb_agg(p) from (select p.*, coalesce(e.exits, 0) as exits from pages p left join exits e using (path) order by views desc limit 40) p),
  'products', (select jsonb_agg(p) from (select * from products order by viewed desc limit 60) p),
  'ctas', (select jsonb_agg(c) from (select * from ctas order by clicks desc limit 30) c)
);
$$;

revoke all on function public.web_behavior_summary(timestamptz, timestamptz) from public, anon, authenticated;

-- Retence: události starší než 13 měsíců se mažou každou noc.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'web_events_retention';
    perform cron.schedule('web_events_retention', '17 3 * * *',
      $job$delete from public.web_events where created_at < now() - interval '13 months'$job$);
  end if;
end $$;
