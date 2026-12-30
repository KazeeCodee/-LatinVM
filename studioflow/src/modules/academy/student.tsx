import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  LockKeyhole,
  MapPin,
  Play,
  PlayCircle,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  activities,
  dateLabel,
  includesActivity,
  nowLocal,
  portal,
  resultLabel,
  type ActivityKind,
  type Student,
  type Lesson,
  type Course,
  type Submission,
  type Internship,
} from "./domain";
import { catalogCourses, courses, lessons, submissions, internships, planLabel } from "./queries";
import { Catalog } from "./catalog";
import { Form } from "./form";
import {
  Empty,
  Field,
  Notes,
  Row,
  Tag,
  Title,
  grid,
  list,
  panel,
  periodLabel,
  planName,
  small,
  split,
} from "./ui";
import { LessonVideo } from "./lesson-video";
import { Agenda, AgendaList, events } from "./agenda";

const myCourses = portal + "/cursos";
const coursePath = (l: Lesson) => myCourses + "/" + l.course_id + "/" + l.id;

function ExploreLink({ primary = false }: { primary?: boolean }) {
  return (
    <Button asChild variant={primary ? "default" : "outline"}>
      <Link href={portal + "/explorar"}>
        <Compass /> Explorar cursos
      </Link>
    </Button>
  );
}

function FirstCourse() {
  return (
    <section className={panel + " space-y-4 border-primary/20 bg-gradient-to-br from-card to-primary/5"}>
      <h2 className="text-xl font-semibold tracking-tight">Elegí tu primer curso</h2>
      <p className={small}>
        Explorá los cursos de tu plan. Cuando te inscribas, vas a ver acá tus clases y tu avance.
      </p>
      <ExploreLink primary />
    </section>
  );
}
function Plan({ person, required }: { person: Student; required?: ActivityKind }) {
  const subscription = person.billing_mode === "subscription";
  const activate = subscription && !person.active;
  return (
    <div className={panel + " space-y-3"}>
      <Tag active={person.active}>{planLabel(person)}</Tag>
      <h2 className="font-semibold">{planName(person)}</h2>
      <p className={small}>{periodLabel(person)}</p>
      {required && (
        <p className="text-sm">
          {required === "masterclass"
            ? "Las masterclasses presenciales están incluidas en el plan Full."
            : "Para postularte a pasantías, necesitás el plan Full."}
        </p>
      )}
      {!subscription && !person.active && (
        <p className={small}>Consultá con el estudio para habilitar el acceso a las clases.</p>
      )}
      <Button asChild variant={activate || required ? "default" : "outline"}>
        <Link href={portal + "/plan"}>
          {activate && !person.paid_until ? "Elegir mi plan" : "Ver mi plan"} <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}

export async function StudentProfile({ person }: { person: Student }) {
  const results = await submissions(person.id);
  return (
    <>
      <Title title="Mi perfil" subtitle="Tus datos, tu plan de estudios y tus resultados." />
      <div className={split}>
        <Form action="profile" submit="Guardar cambios" className={panel}>
          <h2 className="flex items-center gap-2 font-semibold">
            <UserRound size={18} />
            Datos personales
          </h2>
          <Field label="Nombre completo" name="name" defaultValue={person.name} minLength={2} />
          <Field label="Correo de ingreso" defaultValue={person.email} readOnly maxLength={254} />
          <Field
            label="Teléfono (opcional)"
            name="phone"
            type="tel"
            defaultValue={person.phone ?? ""}
            maxLength={40}
            optional
          />
        </Form>
        <Plan person={person} />
      </div>
      <h2 className="font-semibold">Mis resultados</h2>
      {results.length ? (
        <div className={list}>
          {results.map((r) => (
            <Row
              key={r.id}
              title={r.title}
              detail={
                <>
                  {r.course} · {dateLabel(r.submitted)}
                  {r.retry && " · Intento anterior"}
                  {r.feedback && <p className="mt-2 whitespace-pre-wrap">{r.feedback}</p>}
                </>
              }
              badge={<Tag active={r.score !== null}>{resultLabel(r)}</Tag>}
            />
          ))}
        </div>
      ) : (
        <Empty title="Todavía no completaste clases" />
      )}
    </>
  );
}

function Opportunity({ job }: { job: Internship }) {
  const future = job.start > nowLocal(),
    free = job.seats > 0;
  const masterclass = job.kind === "masterclass";
  return (
    <article className={panel + " flex flex-col items-start gap-3"}>
      <Tag active={job.registered || free}>
        {job.registered
          ? future
            ? "Confirmada"
            : "Inscripción registrada"
          : free
            ? job.seats + (job.seats === 1 ? " lugar libre" : " lugares libres")
            : "Cupo completo"}
      </Tag>
      <div>
        <h3 className="text-lg font-semibold">{job.title}</h3>
        {job.client && (
          <p className={small}>
            {masterclass ? "Con " : ""}
            {job.client}
          </p>
        )}
      </div>
      <div className="space-y-2 text-sm">
        <p className="flex gap-2">
          <CalendarDays className="size-4 shrink-0 text-primary" />
          {dateLabel(job.start)} a{" "}
          {job.start.slice(0, 10) === job.end.slice(0, 10) ? job.end.slice(11) : dateLabel(job.end)}
        </p>
        <p className="flex gap-2">
          <MapPin className="size-4 shrink-0 text-primary" />
          {job.location}
        </p>
      </div>
      {job.details && <p className={small + " whitespace-pre-wrap"}>{job.details}</p>}
      {future && (job.registered || free) && (
        <div className="mt-auto border-t pt-3 w-full">
          <Form
            action={job.registered ? "cancel" : "apply"}
            id={job.id}
            secondary={job.registered}
            confirm={
              job.registered
                ? "¿Querés liberar tu lugar en esta " + activities[job.kind].singular + "?"
                : undefined
            }
            submit={job.registered ? "Cancelar inscripción" : masterclass ? "Inscribirme" : "Postularme"}
          />
        </div>
      )}
    </article>
  );
}
export async function Opportunities({
  person,
  kind = "internship",
}: {
  person: Student;
  kind?: ActivityKind;
}) {
  const allowed = includesActivity(person, kind);
  const jobs = await internships(person, kind);
  const masterclass = kind === "masterclass";
  const mine = jobs.filter((j) => j.registered),
    open = jobs.filter((j) => !j.registered);
  return (
    <>
      <Title
        title={activities[kind].title}
        subtitle={
          allowed
            ? "Tu lugar se confirma al inscribirte si hay vacantes. Los horarios son de Buenos Aires."
            : undefined
        }
      />
      {!allowed && (
        <Plan
          person={person}
          required={masterclass || person.billing_mode === "subscription" ? kind : undefined}
        />
      )}
      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">{masterclass ? "Mis masterclasses" : "Mis pasantías"}</h2>
          <div className={grid}>
            {mine.map((j) => (
              <Opportunity key={j.id} job={j} />
            ))}
          </div>
        </section>
      )}
      {allowed && (
        <section className="space-y-3">
          <h2 className="font-semibold">{masterclass ? "Próximas masterclasses" : "Convocatorias"}</h2>
          {open.length ? (
            <div className={grid}>
              {open.map((j) => (
                <Opportunity key={j.id} job={j} />
              ))}
            </div>
          ) : (
            <Empty
              title={
                masterclass ? "No hay otras masterclasses abiertas" : "No hay otras convocatorias abiertas"
              }
            />
          )}
        </section>
      )}
    </>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="mt-auto space-y-2 pt-2">
      <div className="flex justify-between gap-2 text-sm">
        <span>
          {done} de {total} clases
        </span>
        <span className="font-semibold text-primary">{percent}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: percent + "%" }} />
      </div>
    </div>
  );
}
function CourseCards({
  items,
  classes,
  done,
}: {
  items: Course[];
  classes: Lesson[];
  done: Map<string, Submission>;
}) {
  return (
    <div className={grid}>
      {items.map((c) => {
        const rows = classes.filter((l) => l.course_id === c.id);
        return (
          <Link
            key={c.id}
            href={myCourses + "/" + c.id}
            className={panel + " flex flex-col gap-2 transition-colors hover:border-primary/60"}
          >
            <div className="mb-2 flex items-center justify-between text-primary">
              <BookOpen size={21} />
              <ArrowRight size={18} />
            </div>
            <h3 className="text-lg font-semibold">{c.title}</h3>
            {c.summary && <p className={small + " line-clamp-3"}>{c.summary}</p>}
            <Progress total={rows.length} done={rows.filter((l) => done.has(l.id)).length} />
          </Link>
        );
      })}
    </div>
  );
}

function Assessment({ lesson, result }: { lesson: Lesson; result?: Submission }) {
  if (result)
    return (
      <section className={panel + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{result.maximum ? "Tu entrega" : "Clase completada"}</h2>
          <Tag active>{resultLabel(result)}</Tag>
        </div>
        {result.score === null && (
          <p className={small}>
            Tu respuesta a desarrollar está en revisión. La nota final aparecerá acá y en Mi perfil.
          </p>
        )}
        {result.feedback && (
          <div className="rounded-lg bg-primary/5 p-4 text-sm">
            <h3 className="mb-1 font-semibold">Devolución del equipo</h3>
            <p className="whitespace-pre-wrap">{result.feedback}</p>
          </div>
        )}
        {result.answers.map((a, i) => (
          <div key={i} className="space-y-2 border-t pt-3 text-sm">
            <p className="font-medium">
              {i + 1}. {a.prompt}
            </p>
            <p className="whitespace-pre-wrap">{a.response}</p>
            <Tag active={a.earned !== null}>
              {a.earned === null ? "Por corregir" : a.earned + " / " + a.points + " pts"}
            </Tag>
          </div>
        ))}
      </section>
    );
  return (
    <Form
      action="submit"
      id={lesson.id}
      submit={lesson.questions.length ? "Entregar cuestionario" : "Marcar como completada"}
      className={panel}
    >
      <input type="hidden" name="revision" value={lesson.revision} />
      {lesson.questions.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold">Cuestionario</h2>
          <p className={small}>Respondé todas las preguntas. Revisá tus respuestas antes de entregar.</p>
        </div>
      )}
      {lesson.questions.map((q, i) => (
        <fieldset key={i} className="min-w-0 space-y-3">
          <legend className="mb-2 font-medium">
            {i + 1}. {q.prompt} <span className={small}>· {q.points} pts</span>
          </legend>
          {q.kind === "text" ? (
            <Notes name={"answer" + i} label="Tu respuesta" limit={4000} required />
          ) : (
            q.options.map((option, n) => (
              <label
                key={n}
                className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm hover:bg-muted/60 has-checked:border-primary has-checked:bg-primary/5"
              >
                <input
                  required
                  type="radio"
                  className="size-4 shrink-0 accent-primary"
                  name={"answer" + i}
                  value={n}
                />
                {option}
              </label>
            ))
          )}
        </fieldset>
      ))}
    </Form>
  );
}
function LessonList({
  items,
  done,
  current,
}: {
  items: Lesson[];
  done: Map<string, Submission>;
  current?: string;
}) {
  return items.length ? (
    <div className={list}>
      {items.map((l) => {
        const result = done.get(l.id);
        return (
          <Row
            key={l.id}
            href={l.unlocked ? coursePath(l) : undefined}
            title={l.position + ". " + l.title}
            icon={
              !l.unlocked ? (
                <LockKeyhole size={18} />
              ) : result ? (
                <CheckCircle2 size={18} />
              ) : (
                <PlayCircle size={18} />
              )
            }
            detail={
              !l.unlocked && l.available
                ? "Disponible el " + dateLabel(l.available)
                : result
                  ? resultLabel(result)
                  : l.questions.length
                    ? "Video y cuestionario"
                    : "Video"
            }
            badge={l.id === current ? <Tag active>Actual</Tag> : null}
          />
        );
      })}
    </div>
  ) : (
    <Empty title="Todavía no hay clases publicadas" />
  );
}
export async function Classroom({
  person,
  area,
  id,
  lessonId,
  month,
}: {
  person: Student;
  area?: string;
  id?: string;
  lessonId?: string;
  month?: string;
}) {
  if (area === "agenda") {
    const [classes, jobs] = await Promise.all([person.active ? lessons(person) : [], internships(person)]);
    return <Agenda month={month} items={events(classes, jobs)} />;
  }
  if (!person.active)
    return (
      <>
        <Title title="Aula virtual" />
        <Plan person={person} />
      </>
    );
  if (area === "explorar") {
    const available = await catalogCourses(person);
    return (
      <>
        <Title
          title="Explorar cursos"
          subtitle="Elegí los cursos de tu plan. Al inscribirte, se suman a Mis cursos."
          actions={
            <Button variant="outline" asChild>
              <Link href={myCourses}>
                <BookOpen /> Mis cursos
              </Link>
            </Button>
          }
        />
        <Catalog items={available} />
      </>
    );
  }
  const [items, classes, results, jobs] = await Promise.all([
    courses(person),
    lessons(person, id),
    submissions(person.id, undefined, lessonId),
    area === "cursos" ? [] : internships(person),
  ]);
  const done = new Map(results.filter((r) => !r.retry).map((r) => [r.lesson_id, r]));
  const dates = events(classes, jobs);
  if (id) {
    const course = items.find((c) => c.id === id);
    if (!course) notFound();
    const rows = classes.filter((l) => l.course_id === id);
    if (!lessonId)
      return (
        <>
          <Title title={course.title} subtitle={course.summary} back={[myCourses, "Mis cursos"]} />
          <div className={split}>
            <LessonList items={rows} done={done} />
            <div className={panel}>
              <h2 className="font-semibold">Tu avance</h2>
              <Progress done={rows.filter((l) => done.has(l.id)).length} total={rows.length} />
            </div>
          </div>
        </>
      );
    const lesson = rows.find((l) => l.id === lessonId && l.unlocked);
    if (!lesson) notFound();
    const next = rows.slice(rows.indexOf(lesson) + 1).find((l) => l.unlocked);
    return (
      <>
        <Title title={lesson.title} back={[myCourses + "/" + id, course.title]} />
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-5">
            <LessonVideo
              key={lesson.id}
              title={lesson.title}
              video={lesson.video}
              origin={new URL(process.env.APP_URL ?? "http://localhost:4174").origin}
            />
            {lesson.details && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{lesson.details}</p>
            )}
            <Assessment key={lesson.id + lesson.revision} lesson={lesson} result={done.get(lesson.id)} />
            {next && (
              <Button variant="outline" asChild>
                <Link href={coursePath(next)}>
                  Siguiente clase
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <section className="space-y-3">
            <h2 className="font-semibold">En este curso</h2>
            <LessonList items={rows} done={done} current={lesson.id} />
          </section>
        </div>
      </>
    );
  }
  const cards = <CourseCards items={items} classes={classes} done={done} />;
  if (area === "cursos")
    return (
      <>
        <Title
          title="Mis cursos"
          subtitle={planName(person)}
          actions={items.length ? <ExploreLink /> : undefined}
        />
        {items.length ? cards : <FirstCourse />}
      </>
    );
  const next = classes.find((l) => l.unlocked && !done.has(l.id));
  const upcoming = dates.filter((d) => d.date >= nowLocal()).slice(0, 4);
  return (
    <>
      <Title
        title={"Hola, " + person.name.split(" ")[0]}
        subtitle={planName(person) + " · " + periodLabel(person)}
        actions={
          <Button asChild variant="outline">
            <Link href={portal + "/plan"}>
              Mi plan <ArrowRight />
            </Link>
          </Button>
        }
      />
      <div className={split}>
        {!items.length ? (
          <FirstCourse />
        ) : (
          <section
            className={panel + " space-y-4 border-primary/20 bg-gradient-to-br from-card to-primary/5"}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <PlayCircle size={19} />
              {next ? "Próxima clase" : "Tu avance"}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {next?.title ??
                (!classes.length
                  ? "Pronto vas a tener clases"
                  : classes.every((l) => done.has(l.id))
                    ? "Estás al día"
                    : "Hay clases programadas")}
            </h2>
            {next && <p className={small}>{items.find((c) => c.id === next.course_id)?.title}</p>}
            {classes.length > 0 && (
              <Progress total={classes.length} done={classes.filter((l) => done.has(l.id)).length} />
            )}
            {next && (
              <Button asChild>
                <Link href={coursePath(next)}>
                  <Play />
                  Ir a la clase
                </Link>
              </Button>
            )}
          </section>
        )}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold">
              <Clock3 size={17} />
              En tu agenda
            </h2>
            <Link className="text-sm font-medium text-primary" href={portal + "/agenda"}>
              Ver mes
            </Link>
          </div>
          <AgendaList items={upcoming} />
        </section>
      </div>
      {items.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Mis cursos</h2>
            <ExploreLink />
          </div>
          {cards}
        </>
      )}
    </>
  );
}
