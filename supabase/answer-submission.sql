create table if not exists public.challenge_answers (
  challenge_id text primary key,
  answer text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.challenge_progress (
  student_uid text not null,
  challenge_id text not null references public.challenge_answers(challenge_id) on delete cascade,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  solved boolean not null default false,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  started_at timestamptz,
  hints_taken integer not null default 0,
  solved_at timestamptz,
  primary key (student_uid, challenge_id),
  constraint challenge_progress_hints_taken_check check (hints_taken >= 0)
);

alter table public.challenge_progress
  add column if not exists started_at timestamptz,
  add column if not exists hints_taken integer not null default 0;

alter table public.challenge_progress
  drop constraint if exists challenge_progress_hints_taken_check,
  add constraint challenge_progress_hints_taken_check check (hints_taken >= 0);

create table if not exists public.challenge_attempts (
  id bigint generated always as identity primary key,
  student_uid text not null,
  challenge_id text not null references public.challenge_answers(challenge_id) on delete cascade,
  attempt_number integer not null check (attempt_number > 0),
  correct boolean not null,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  created_at timestamptz not null default now(),
  unique (student_uid, challenge_id, attempt_number)
);

alter table public.challenge_answers enable row level security;
alter table public.challenge_progress enable row level security;
alter table public.challenge_attempts enable row level security;

revoke all on table public.challenge_answers from anon, authenticated;
grant select, insert, update, delete on table public.challenge_answers to authenticated;
grant all on table public.challenge_answers to service_role;

revoke all on table public.challenge_progress, public.challenge_attempts from anon, authenticated;
grant all on table public.challenge_progress, public.challenge_attempts to service_role;
grant usage, select on sequence public.challenge_attempts_id_seq to service_role;

drop policy if exists "Approved moderators can manage challenge answers"
on public.challenge_answers;

create policy "Approved moderators can manage challenge answers"
on public.challenge_answers
for all
to authenticated
using ((select auth.jwt() ->> 'moderator') = 'true')
with check ((select auth.jwt() ->> 'moderator') = 'true');

create or replace function public.submit_challenge_answer(
  p_student_uid text,
  p_challenge_id text,
  p_answer text,
  p_previous_challenge_ids text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_answer text;
  previous_challenge_id text;
  progress_row public.challenge_progress%rowtype;
  next_attempt integer;
  answer_is_correct boolean;
  awarded_points integer;
  total_points integer;
begin
  if p_student_uid is null or p_student_uid = '' or p_challenge_id is null or p_answer is null then
    return jsonb_build_object('error', 'invalid_submission');
  end if;

  select answer
  into expected_answer
  from public.challenge_answers
  where challenge_id = p_challenge_id;

  if not found then
    return jsonb_build_object('error', 'answer_not_configured');
  end if;

  foreach previous_challenge_id in array coalesce(p_previous_challenge_ids, array[]::text[])
  loop
    if not exists (
      select 1
      from public.challenge_progress
      where student_uid = p_student_uid
        and challenge_id = previous_challenge_id
        and solved = true
    ) then
      return jsonb_build_object('error', 'challenge_locked');
    end if;
  end loop;

  insert into public.challenge_progress (student_uid, challenge_id)
  values (p_student_uid, p_challenge_id)
  on conflict (student_uid, challenge_id) do nothing;

  select *
  into progress_row
  from public.challenge_progress
  where student_uid = p_student_uid
    and challenge_id = p_challenge_id
  for update;

  if progress_row.solved then
    select coalesce(sum(points_awarded), 0)
    into total_points
    from public.challenge_progress
    where student_uid = p_student_uid;

    return jsonb_build_object(
      'challengeId', p_challenge_id,
      'correct', true,
      'alreadySolved', true,
      'attemptNumber', progress_row.attempt_count,
      'pointsAwarded', progress_row.points_awarded,
      'totalPoints', total_points
    );
  end if;

  next_attempt := progress_row.attempt_count + 1;
  answer_is_correct := p_answer = expected_answer;
  awarded_points := case
    when answer_is_correct and next_attempt = 1 then 1000
    when answer_is_correct then 700
    else 0
  end;

  insert into public.challenge_attempts (
    student_uid,
    challenge_id,
    attempt_number,
    correct,
    points_awarded
  )
  values (
    p_student_uid,
    p_challenge_id,
    next_attempt,
    answer_is_correct,
    awarded_points
  );

  update public.challenge_progress
  set attempt_count = next_attempt,
      solved = answer_is_correct,
      points_awarded = awarded_points,
      solved_at = case when answer_is_correct then now() else null end
  where student_uid = p_student_uid
    and challenge_id = p_challenge_id;

  select coalesce(sum(points_awarded), 0)
  into total_points
  from public.challenge_progress
  where student_uid = p_student_uid;

  return jsonb_build_object(
    'challengeId', p_challenge_id,
    'correct', answer_is_correct,
    'alreadySolved', false,
    'attemptNumber', next_attempt,
    'pointsAwarded', awarded_points,
    'totalPoints', total_points
  );
end;
$$;

revoke all on function public.submit_challenge_answer(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.submit_challenge_answer(text, text, text, text[]) to service_role;
