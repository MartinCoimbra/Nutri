-- Pegá este archivo en el SQL Editor de Supabase y ejecutalo una vez.

create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('PATIENT', 'NUTRITIONIST')),
  created_at timestamptz not null
);

create table if not exists patients (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  nutritionist_id text not null references users (id),
  status text not null check (status in ('ACTIVE', 'INACTIVE')),
  last_seen_plan_version integer not null default 0,
  created_at timestamptz not null
);

create table if not exists plans (
  id text primary key,
  patient_id text not null unique references patients (id) on delete cascade,
  nutritionist_id text not null references users (id),
  version integer not null default 0,
  change_summary text not null default '',
  published_at timestamptz,
  draft jsonb not null,
  published jsonb,
  versions jsonb not null default '[]'::jsonb
);

create table if not exists meals (
  id text primary key,
  patient_id text not null references patients (id) on delete cascade,
  date date not null,
  meal_type text not null check (meal_type in ('BREAKFAST', 'LUNCH', 'SNACK', 'DINNER', 'OTHER')),
  created_at timestamptz not null,
  unique (patient_id, date, meal_type)
);

create table if not exists consumptions (
  id text primary key,
  meal_id text not null references meals (id) on delete cascade,
  food_equivalence_id text not null,
  food_name_snapshot text not null,
  quantity_consumed numeric not null,
  quantity_unit_snapshot text not null,
  portions_consumed numeric not null,
  plan_version integer not null,
  group_id text not null,
  group_name_snapshot text not null,
  group_color_snapshot text not null,
  daily_limit_snapshot numeric not null,
  group_unit_snapshot text not null,
  notes text not null default '',
  created_at timestamptz not null,
  updated_at timestamptz not null
);

alter table users enable row level security;
alter table patients enable row level security;
alter table plans enable row level security;
alter table meals enable row level security;
alter table consumptions enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on
  public.users,
  public.patients,
  public.plans,
  public.meals,
  public.consumptions
to service_role;
