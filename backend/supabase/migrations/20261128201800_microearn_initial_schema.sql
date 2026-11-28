-- ALREADY APPLIED to Supabase project MicroEarn (gtnrlxzpcjbzwvjqlifv). Kept here for the record.
create table public.tasks (
  id bigint generated always as identity primary key,
  title text not null,
  kind text not null check (kind in ('fuel_price','demo_code')),
  lat double precision not null,
  lng double precision not null,
  radius_m int not null default 300,
  bounty_usdc numeric(10,2) not null check (bounty_usdc > 0 and bounty_usdc <= 2),
  challenge_code text,
  reason text,
  expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open','paid','refunded')),
  post_sig text,
  refund_sig text,
  created_at timestamptz default now()
);
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_id bigint references public.tasks(id),
  worker_pubkey text not null,
  photo_path text not null,
  lat double precision, lng double precision,
  captured_at timestamptz,
  image_hash text,
  signature text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  vision jsonb,
  payout_sig text,
  created_at timestamptz default now()
);
create index submissions_image_hash_idx on public.submissions(image_hash);
create index submissions_worker_idx on public.submissions(worker_pubkey, created_at);
create index submissions_task_idx on public.submissions(task_id);
create table public.price_points (
  id bigint generated always as identity primary key,
  submission_id uuid references public.submissions(id),
  lat double precision not null, lng double precision not null,
  station_name text, brand text,
  price_ngn_per_litre numeric(10,2) not null,
  observed_at timestamptz default now()
);
create index price_points_submission_idx on public.price_points(submission_id);
create table public.workers (
  pubkey text primary key,
  approved_count int not null default 0,
  rejected_count int not null default 0,
  total_earned_usdc numeric(10,2) not null default 0,
  tier text not null default 'new' check (tier in ('new','trusted','blocked')),
  created_at timestamptz default now()
);
create table public.agent_log (
  id bigint generated always as identity primary key,
  message text not null,
  data jsonb,
  created_at timestamptz default now()
);
alter table public.tasks enable row level security;
alter table public.submissions enable row level security;
alter table public.price_points enable row level security;
alter table public.workers enable row level security;
alter table public.agent_log enable row level security;
create policy "public read tasks" on public.tasks for select to anon, authenticated using (true);
create policy "public read submissions" on public.submissions for select to anon, authenticated using (true);
create policy "public read price_points" on public.price_points for select to anon, authenticated using (true);
create policy "public read workers" on public.workers for select to anon, authenticated using (true);
create policy "public read agent_log" on public.agent_log for select to anon, authenticated using (true);
alter publication supabase_realtime add table public.tasks, public.submissions, public.price_points, public.workers, public.agent_log;
insert into storage.buckets (id, name, public) values ('photos', 'photos', true);
create policy "public read photos" on storage.objects for select to anon, authenticated using (bucket_id = 'photos');
