-- =========================================================
-- Skema database pendaftaran ALTI Kab. Probolinggo
-- Jalankan sekali di Supabase: Dashboard → SQL Editor → New query → Run
-- =========================================================

create table if not exists public.registrations (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique,
  event_slug          text not null,
  category_id         text not null,
  full_name           text not null,
  bib_name            text not null default '',
  gender              text not null check (gender in ('L','P')),
  birth_date          date not null,
  email               text not null,
  phone               text not null,
  city                text not null,
  community           text not null default '',
  jersey_size         text not null default '',
  blood_type          text not null default '',
  medical_notes       text not null default '',
  emergency_name      text not null default '',
  emergency_phone     text not null default '',
  emergency_relation  text not null default '',
  answers             jsonb not null default '{}'::jsonb,
  price               integer not null,
  unique_code         integer not null default 0,
  amount              integer not null,
  status              text not null default 'pending'
                      check (status in ('pending','uploaded','paid','rejected','waitlist')),
  proof_path          text,
  proof_uploaded_at   timestamptz,
  admin_note          text not null default '',
  verified_at         timestamptz,
  created_at          timestamptz not null default now()
);

create index if not exists registrations_event_idx on public.registrations (event_slug, status);
create index if not exists registrations_phone_idx on public.registrations (event_slug, phone);
create index if not exists registrations_email_idx on public.registrations (event_slug, email);

-- Kunci tabel: hanya server (service role key) yang boleh baca/tulis.
alter table public.registrations enable row level security;

-- Bucket privat untuk bukti transfer
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti-transfer', 'bukti-transfer', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- ---------------------------------------------------------
-- Pengaturan website (foto background beranda, dll.)
-- ---------------------------------------------------------
create table if not exists public.site_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.site_settings enable row level security;

-- Bucket publik untuk foto background yang diupload admin
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------
-- Event (dikelola lewat Admin → Event)
-- ---------------------------------------------------------
create table if not exists public.events (
  slug        text primary key,
  sort        integer not null default 0,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.events enable row level security;

-- ---------------------------------------------------------
-- Timing: BIB, status lomba, catatan waktu scan
-- ---------------------------------------------------------
alter table public.registrations add column if not exists bib text;
alter table public.registrations add column if not exists race_status text
  check (race_status in ('DNF','DNS','DQ'));
create unique index if not exists registrations_bib_idx on public.registrations (event_slug, bib) where bib is not null;

create table if not exists public.timing_records (
  id          uuid primary key default gen_random_uuid(),
  event_slug  text not null,
  bib         text not null,
  point       text not null,
  time_ms     bigint not null,
  source      text not null default 'scan',
  device      text not null default '',
  client_id   text not null unique,
  created_at  timestamptz not null default now()
);
create index if not exists timing_event_idx on public.timing_records (event_slug, bib);
alter table public.timing_records enable row level security;

-- ---------------------------------------------------------
-- Database atlet (Des 2026) — dikelola lewat Admin → Atlet
-- ---------------------------------------------------------
create table if not exists public.athletes (
  slug        text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.athletes enable row level security;

-- Catatan keuangan / uang kas (Des 2026) — dikelola lewat Admin → Keuangan
create table if not exists public.finance (
  id          text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.finance enable row level security;

-- Waiting list (Nov 2026): izinkan status 'waitlist' di database yang sudah ada
alter table public.registrations drop constraint if exists registrations_status_check;
alter table public.registrations add constraint registrations_status_check
  check (status in ('pending','uploaded','paid','rejected','waitlist'));
