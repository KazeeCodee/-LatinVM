-- Enrollments define a plan's allowlist. Subscriptions belong to the student
-- and survive changes to that allowlist, plan dates and course publication.
create table private.course_subscriptions (
  student_id uuid not null references private.students(id) on delete cascade,
  course_id uuid not null references private.courses(id) on delete cascade,
  subscribed_at timestamptz not null default now(),
  primary key (student_id, course_id)
);
create index course_subscriptions_course on private.course_subscriptions(course_id);
alter table private.course_subscriptions enable row level security;
revoke all on private.course_subscriptions from public, anon, authenticated;

-- Keep courses with existing work in Mis cursos, including previous attempts.
insert into private.course_subscriptions(student_id, course_id, subscribed_at)
select a.student_id, l.course_id, min(a.submitted_at)
from private.submissions a join private.lessons l on l.id = a.lesson_id
group by a.student_id, l.course_id;
