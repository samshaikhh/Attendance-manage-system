-- ============================================================================
-- ClassRoll — Student Attendance Management System (Supabase / PostgreSQL)
-- Paste this entire script into: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. MENTORS (allowlist managed ONLY in Supabase Dashboard / SQL Editor)
create table if not exists public.mentors (
  email text primary key
    check (email = lower(email) and email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'),
  name text check (name is null or char_length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

-- Seed the first authorized mentor (replace or add more emails as needed)
insert into public.mentors (email, name)
values ('iamsamsershaikh@gmail.com', 'Primary Mentor')
on conflict (email) do nothing;

-- 2. ATOMIC STUDENT ID COUNTER
create table if not exists public.counters (
  id text primary key,
  last_number integer not null default 0 check (last_number >= 0)
);

insert into public.counters (id, last_number)
values ('students', 0)
on conflict (id) do nothing;

-- 3. RESERVED STUDENT IDS (write-once lookup so an ID is never reused)
create table if not exists public.student_ids (
  student_id text primary key check (student_id ~ '^STU[0-9]{3,}$'),
  student_uid text not null check (student_uid ~ '^[a-zA-Z0-9_-]+$' and char_length(student_uid) between 1 and 128),
  reserved_at timestamptz not null default now()
);

-- 4. STUDENTS
create table if not exists public.students (
  uid text primary key check (uid ~ '^[a-zA-Z0-9_-]+$' and char_length(uid) between 1 and 128),
  student_id text not null unique references public.student_ids (student_id),
  name text not null check (char_length(trim(name)) between 1 and 120),
  email text not null check (email = lower(email) and email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'),
  role text not null default 'student' check (role = 'student'),
  created_at timestamptz not null default now()
);

-- 5. ATTENDANCE (deterministic key: {student_id}_{YYYY-MM-DD})
create table if not exists public.attendance (
  id text primary key check (id = student_id || '_' || attendance_date),
  student_id text not null references public.student_ids (student_id),
  student_uid text not null check (student_uid ~ '^[a-zA-Z0-9_-]+$' and char_length(student_uid) between 1 and 128),
  attendance_date text not null check (attendance_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  status text not null check (status in ('Present', 'Absent', 'Leave')),
  marked_by text not null check (marked_by = lower(marked_by) and marked_by ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'),
  marked_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);

-- Helpful indexes for fast mentor & student queries
create index if not exists idx_attendance_student_uid on public.attendance (student_uid);
create index if not exists idx_attendance_date on public.attendance (attendance_date);
create index if not exists idx_students_student_id on public.students (student_id);

-- ============================================================================
-- Helper Function: Check if the signed-in user is an authorized mentor
-- ============================================================================
create or replace function public.is_mentor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and coalesce(auth.jwt() ->> 'email', '') <> ''
    and exists (
      select 1
      from public.mentors m
      where m.email = lower(auth.jwt() ->> 'email')
    );
$$;

-- Helper Function: Zero-pad numeric counter into STU001, STU002, ..., STU1000
create or replace function public.format_student_id(num integer)
returns text
language sql
immutable
as $$
  select 'STU' || case
    when num < 1000 then lpad(num::text, 3, '0')
    else num::text
  end;
$$;

-- ============================================================================
-- Atomic Student Registration RPCs (prevents duplicate IDs under concurrency)
-- ============================================================================

-- 1. Auto-register the currently signed-in Google user as a student
create or replace function public.register_current_student()
returns public.students
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_raw_name text := coalesce(
    auth.jwt() -> 'user_metadata' ->> 'full_name',
    auth.jwt() -> 'user_metadata' ->> 'name',
    split_part(v_email, '@', 1),
    'Student'
  );
  v_name text := left(trim(regexp_replace(v_raw_name, '\s+', ' ', 'g')), 120);
  v_existing public.students;
  v_next_number integer;
  v_student_id text;
  v_created public.students;
begin
  if v_uid is null or v_email = '' then
    raise exception 'Authentication required with a verified email address.';
  end if;

  if public.is_mentor() then
    raise exception 'Authorized mentors cannot register as students.';
  end if;

  -- Return existing student record without creating duplicates
  select * into v_existing from public.students where uid = v_uid;
  if found then
    return v_existing;
  end if;

  -- Lock counter row so simultaneous sign-ins never get the same Student ID
  update public.counters
  set last_number = last_number + 1
  where id = 'students'
  returning last_number into v_next_number;

  if v_next_number is null then
    insert into public.counters (id, last_number)
    values ('students', 1)
    returning last_number into v_next_number;
  end if;

  v_student_id := public.format_student_id(v_next_number);

  insert into public.student_ids (student_id, student_uid)
  values (v_student_id, v_uid);

  insert into public.students (uid, student_id, name, email, role)
  values (v_uid, v_student_id, coalesce(nullif(v_name, ''), 'Student'), v_email, 'student')
  returning * into v_created;

  return v_created;
end;
$$;

-- 2. Allow a mentor to manually add a student with an auto-generated Student ID
create or replace function public.add_student_manually(p_name text, p_email text)
returns public.students
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 120);
  v_email text := lower(trim(coalesce(p_email, '')));
  v_doc_id text := 'manual_' || replace(gen_random_uuid()::text, '-', '');
  v_next_number integer;
  v_student_id text;
  v_created public.students;
begin
  if not public.is_mentor() then
    raise exception 'Only authorized mentors can add students manually.';
  end if;

  if char_length(v_name) < 1 then
    raise exception 'Student name is required.';
  end if;

  if v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    raise exception 'Please provide a valid email address.';
  end if;

  update public.counters
  set last_number = last_number + 1
  where id = 'students'
  returning last_number into v_next_number;

  if v_next_number is null then
    insert into public.counters (id, last_number)
    values ('students', 1)
    returning last_number into v_next_number;
  end if;

  v_student_id := public.format_student_id(v_next_number);

  insert into public.student_ids (student_id, student_uid)
  values (v_student_id, v_doc_id);

  insert into public.students (uid, student_id, name, email, role)
  values (v_doc_id, v_student_id, v_name, v_email, 'student')
  returning * into v_created;

  return v_created;
end;
$$;

-- Grant execute permissions only to authenticated users
revoke all on function public.register_current_student() from public;
grant execute on function public.register_current_student() to authenticated;

revoke all on function public.add_student_manually(text, text) from public;
grant execute on function public.add_student_manually(text, text) to authenticated;

-- ============================================================================
-- Triggers: Protect Immutable Columns
-- ============================================================================
create or replace function public.lock_student_immutable_fields()
returns trigger
language plpgsql
as $$
begin
  if new.uid <> old.uid
     or new.student_id <> old.student_id
     or new.email <> old.email
     or new.role <> old.role
     or new.created_at <> old.created_at then
    raise exception 'Only the student name may be updated. ID, UID, email, role, and created_at are locked.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lock_student_immutable_fields on public.students;
create trigger trg_lock_student_immutable_fields
before update on public.students
for each row execute function public.lock_student_immutable_fields();

create or replace function public.lock_attendance_immutable_fields()
returns trigger
language plpgsql
as $$
begin
  if new.id <> old.id
     or new.student_id <> old.student_id
     or new.student_uid <> old.student_uid
     or new.attendance_date <> old.attendance_date then
    raise exception 'Only status, marked_by, and marked_at may be updated on an attendance record.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lock_attendance_immutable_fields on public.attendance;
create trigger trg_lock_attendance_immutable_fields
before update on public.attendance
for each row execute function public.lock_attendance_immutable_fields();

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
alter table public.mentors enable row level security;
alter table public.counters enable row level security;
alter table public.student_ids enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;

-- MENTORS: Users can check ONLY their own email; clients can never write.
drop policy if exists "mentors_read_own" on public.mentors;
create policy "mentors_read_own"
  on public.mentors for select
  to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

-- COUNTERS: No direct client access (managed strictly by RPC functions).
-- (With RLS enabled and no policies, all direct reads/writes are denied.)

-- STUDENT_IDS: Mentors can view reservations; nobody can modify directly.
drop policy if exists "student_ids_mentor_select" on public.student_ids;
create policy "student_ids_mentor_select"
  on public.student_ids for select
  to authenticated
  using (public.is_mentor());

-- STUDENTS: Mentors manage all records; students can read ONLY their own row.
drop policy if exists "students_select_own_or_mentor" on public.students;
create policy "students_select_own_or_mentor"
  on public.students for select
  to authenticated
  using (public.is_mentor() or uid = auth.uid()::text);

drop policy if exists "students_mentor_update" on public.students;
create policy "students_mentor_update"
  on public.students for update
  to authenticated
  using (public.is_mentor())
  with check (public.is_mentor() and role = 'student');

drop policy if exists "students_mentor_delete" on public.students;
create policy "students_mentor_delete"
  on public.students for delete
  to authenticated
  using (public.is_mentor());

-- ATTENDANCE: Mentors create/update/read all; students read ONLY their own rows.
drop policy if exists "attendance_select_own_or_mentor" on public.attendance;
create policy "attendance_select_own_or_mentor"
  on public.attendance for select
  to authenticated
  using (public.is_mentor() or student_uid = auth.uid()::text);

drop policy if exists "attendance_mentor_insert" on public.attendance;
create policy "attendance_mentor_insert"
  on public.attendance for insert
  to authenticated
  with check (
    public.is_mentor()
    and marked_by = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "attendance_mentor_update" on public.attendance;
create policy "attendance_mentor_update"
  on public.attendance for update
  to authenticated
  using (public.is_mentor())
  with check (
    public.is_mentor()
    and marked_by = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
