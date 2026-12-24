import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BookOpen,
  BriefcaseBusiness,
  ChevronRight,
  FileCheck2,
  GraduationCap,
  Pencil,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  base,
  dateLabel,
  resultLabel,
  today,
  type Course,
  type Lesson,
  type Student,
  type Submission,
} from "./domain";
import {
  courses,
  lessons,
  students,
  student,
  assignments,
  subscriptions,
  internships,
  placements,
  submissions,
  planLabel,
} from "./queries";
import { AccessSelector, Form, QuizBuilder } from "./form";
import { Empty, Field, Notes, Publish, Row, Tag, Title, grid, list, pair, panel, small, split } from "./ui";

const catalog = base + "/cursos",
  people = base + "/estudiantes",
  jobs = base + "/pasantias",
  reviews = base + "/correcciones";

function CourseForm({ course }: { course?: Course }) {
  return (
    <Form action="course" id={course?.id} submit={course ? "Guardar curso" : "Crear curso"}>
      <Field label="Nombre del curso" name="title" defaultValue={course?.title} />
      <Notes label="Descripción" value={course?.summary} />
      <Publish value={course?.published} label="Publicar curso" />
      <p className={small}>
        Al publicarlo, los estudiantes que lo tengan en su plan van a poder inscribirse desde Explorar cursos.
      </p>
    </Form>
  );
}
function LessonEditor({ course, lesson, position }: { course: Course; lesson?: Lesson; position: number }) {
  return (
    <>
      <Title title={lesson ? "Editar clase" : "Nueva clase"} back={[catalog + "/" + course.id, course.title]} />
      <Form className={panel + " max-w-4xl"} action="lesson" id={lesson?.id} submit="Guardar clase">
        <input type="hidden" name="courseId" value={course.id} />
        <input type="hidden" name="revision" value={lesson?.revision ?? ""} />
        <Field label="Título de la clase" name="title" defaultValue={lesson?.title} />
        <Field
          label="Enlace de YouTube"
          name="video"
          type="url"
          maxLength={2048}
          placeholder="https://www.youtube.com/watch?v=…"
          defaultValue={lesson ? "https://www.youtube.com/watch?v=" + lesson.video : ""}
        />
        <p className={small}>Usá un video público u oculto que permita la reproducción en otros sitios.</p>
        <Notes label="Descripción y consignas" value={lesson?.details} />
        <div className={pair}>
          <Field
            label="Orden en el curso"
            name="position"
            type="number"
            min="1"
            max="9999"
            defaultValue={lesson?.position ?? position}
          />
          <Field
            label="Disponible desde (opcional)"
            name="available"
            type="datetime-local"
            optional
            defaultValue={lesson?.available ?? ""}
          />
        </div>
        <p className={small}>
          Horario de Buenos Aires. Si dejás la fecha vacía, la clase estará disponible al publicarla.
        </p>
        <QuizBuilder initial={lesson?.questions ?? []} />
        <Publish value={lesson?.published} label="Publicar clase" />
      </Form>
    </>
  );
}
export async function AdminCourses({ id, lessonId }: { id?: string; lessonId?: string }) {
  if (id === "nuevo")
    return (
      <>
        <Title title="Nuevo curso" back={[catalog, "Cursos"]} />
        <div className={panel + " max-w-2xl"}>
          <CourseForm />
        </div>
      </>
    );
  const [items, classes] = await Promise.all([courses(), lessons(undefined, id)]);
  if (!id)
    return (
      <>
        <Title
          title="Cursos"
          subtitle="Organizá las clases y sus cuestionarios."
          add={[catalog + "/nuevo", "Nuevo curso"]}
        />
        {!items.length ? (
          <Empty title="Todavía no hay cursos">Creá el primero y agregale las clases en orden.</Empty>
        ) : (
          <div className={grid}>
            {items.map((course) => {
              const rows = classes.filter((l) => l.course_id === course.id);
              return (
                <Link
                  href={catalog + "/" + course.id}
                  className={panel + " flex flex-col gap-3 transition-colors hover:border-primary/50"}
                  key={course.id}
                >
                  <div className="flex items-center justify-between">
                    <BookOpen size={21} className="text-primary" />
                    <Tag active={course.published}>{course.published ? "Publicado" : "Borrador"}</Tag>
                  </div>
                  <h2 className="text-lg font-semibold">{course.title}</h2>
                  {course.summary && <p className={small + " line-clamp-3"}>{course.summary}</p>}
                  <p className={small + " mt-auto flex items-center justify-between border-t pt-3"}>
                    {rows.length} clases · {rows.filter((l) => l.published).length} publicadas{" "}
                    <ChevronRight size={16} />
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </>
    );
  const course = items.find((c) => c.id === id);
  if (!course) notFound();
  if (lessonId) {
    const lesson = classes.find((l) => l.id === lessonId);
    if (!lesson && lessonId !== "nuevo") notFound();
    return <LessonEditor course={course} lesson={lesson} position={(classes.at(-1)?.position ?? 0) + 1} />;
  }
  return (
    <>
      <Title
        title={course.title}
        back={[catalog, "Cursos"]}
        add={[catalog + "/" + id + "/nuevo", "Nueva clase"]}
      />
      <div className={split}>
        <section className="space-y-3">
          <h2 className="font-semibold">Clases del curso</h2>
          {!classes.length ? (
            <Empty title="Agregá tu primera clase">
              Vas a poder incluir el video, la fecha y la evaluación.
            </Empty>
          ) : (
            <div className={list}>
              {classes.map((l) => (
                <Row
                  key={l.id}
                  href={catalog + "/" + id + "/" + l.id}
                  icon={<Video size={18} />}
                  title={l.position + ". " + l.title}
                  detail={
                    (l.available ? dateLabel(l.available) + " · " : "") + l.questions.length + " preguntas"
                  }
                  badge={
                    <Tag active={l.published}>
                      {!l.published ? "Borrador" : l.unlocked ? "Publicada" : "Programada"}
                    </Tag>
                  }
                />
              ))}
            </div>
          )}
        </section>
        <section className={panel + " space-y-4"}>
          <h2 className="flex items-center gap-2 font-semibold">
            <Pencil size={16} />
            Datos del curso
          </h2>
          <CourseForm course={course} />
        </section>
      </div>
    </>
  );
}

function StudentForm({ person, items, selected }: { person?: Student; items: Course[]; selected: string[] }) {
  return (
    <Form
      action="student"
      id={person?.id}
      submit={person ? "Guardar estudiante" : "Crear estudiante"}
      className={panel}
    >
      <h2 className="font-semibold">Datos de acceso</h2>
      <div className={pair}>
        <Field name="name" label="Nombre completo" minLength={2} defaultValue={person?.name} />
        <Field
          name="phone"
          label="Teléfono (opcional)"
          maxLength={40}
          type="tel"
          optional
          defaultValue={person?.phone ?? ""}
        />
        <Field
          name="email"
          label="Correo electrónico"
          type="email"
          maxLength={254}
          readOnly={!!person}
          defaultValue={person?.email}
        />
        {!person && (
          <Field
            name="password"
            label="Contraseña inicial"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            placeholder="Mínimo 8 caracteres"
          />
        )}
        <label className="grid gap-2 text-sm font-medium">
          Estado de la cuenta
          <NativeSelect name="status" defaultValue={person?.status ?? "active"}>
            <option value="active">Activa</option>
            <option value="suspended">Suspendida</option>
          </NativeSelect>
        </label>
      </div>
      <h2 className="border-t pt-4 font-semibold">Plan y vigencia</h2>
      <Field name="plan" label="Nombre del plan" defaultValue={person?.plan ?? "Plan estudiantil"} />
      <div className={pair}>
        <Field name="start" type="date" label="Desde" defaultValue={person?.start ?? today()} />
        <Field name="end" type="date" label="Hasta (opcional)" optional defaultValue={person?.end ?? ""} />
      </div>
      <AccessSelector
        all={person?.all_courses ?? true}
        courses={items.map(({ id, title }) => ({ id, title }))}
        selected={selected}
      />
    </Form>
  );
}

export async function AdminStudents({ id, query }: { id?: string; query: string }) {
  if (!id) {
    const items = await students();
    const results = items.filter((s) =>
      (s.name + " " + s.email).toLowerCase().includes(query.trim().toLowerCase()),
    );
    return (
      <>
        <Title
          title="Estudiantes"
          subtitle="Administrá las cuentas, los cursos y la vigencia de cada plan."
          add={[people + "/nuevo", "Nuevo estudiante"]}
        />
        {!!items.length && (
          <form className="flex max-w-lg gap-2" action={people}>
            <Input name="q" placeholder="Nombre o correo" aria-label="Buscar estudiante" defaultValue={query} />
            <Button variant="outline">Buscar</Button>
          </form>
        )}
        {results.length ? (
          <div className={list}>
            {results.map((s) => (
              <Row
                key={s.id}
                href={people + "/" + s.id}
                icon={<GraduationCap size={19} />}
                title={s.name}
                detail={s.email + " · " + s.plan}
                badge={<Tag active={s.active}>{planLabel(s)}</Tag>}
              />
            ))}
          </div>
        ) : (
          <Empty title={items.length ? "No encontramos coincidencias" : "Todavía no hay estudiantes"}>
            {!items.length && "Creá un acceso y asignale un plan."}
          </Empty>
        )}
      </>
    );
  }
  const current = id !== "nuevo";
  const [person, items, selected, results, subscribed] = await Promise.all([
    current ? student(id) : undefined,
    courses(),
    current ? assignments(id) : [],
    current ? submissions(id) : [],
    current ? subscriptions(id) : [],
  ]);
  return (
    <>
      <Title title={person?.name ?? "Nuevo estudiante"} back={[people, "Estudiantes"]} />
      <div className={current ? split : "max-w-3xl"}>
        <StudentForm person={person} items={items} selected={selected} />
        {current && (
          <section className="space-y-3">
            <h2 className="font-semibold">Cursos elegidos</h2>
            {subscribed.length ? (
              <div className={list}>
                {subscribed.map((c) => (
                  <Row
                    key={c.id}
                    href={catalog + "/" + c.id}
                    title={c.title}
                    detail={"Inscripción · " + dateLabel(c.since)}
                    badge={!c.available && <Tag>Sin acceso actual</Tag>}
                  />
                ))}
              </div>
            ) : (
              <Empty title="Todavía no se inscribió en cursos" />
            )}
            <h2 className="font-semibold">Entregas y resultados</h2>
            {results.length ? <ReviewList items={results} personal /> : <Empty title="Sin entregas" />}
          </section>
        )}
      </div>
    </>
  );
}

function ReviewList({ items, personal = false }: { items: Submission[]; personal?: boolean }) {
  return (
    <div className={list}>
      {items.map((s) => (
        <Row
          key={s.id}
          href={reviews + "/" + s.id}
          title={personal ? s.title : s.name}
          detail={(personal ? s.course : s.course + " · " + s.title) + " · " + dateLabel(s.submitted)}
          badge={<Tag active={s.score !== null}>{s.retry ? "Intento anterior" : resultLabel(s)}</Tag>}
        />
      ))}
    </div>
  );
}

export async function AdminReviews({ id }: { id?: string }) {
  const results = await submissions(undefined, id);
  if (!id) {
    const queue = results.filter((r) => r.score === null),
      done = results.filter((r) => r.score !== null);
    return (
      <>
        <Title
          title="Correcciones"
          subtitle="Las respuestas a desarrollar esperan tu revisión. Las de opción múltiple se corrigen al entregar."
        />
        <section className="space-y-3">
          <h2 className="font-semibold">Pendientes · {queue.length}</h2>
          {queue.length ? <ReviewList items={queue} /> : <Empty title="Estás al día" />}
        </section>
        {done.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-semibold">Historial</h2>
            <ReviewList items={done} />
          </section>
        )}
      </>
    );
  }
  const s = results[0];
  if (!s) notFound();
  const pending = s.score === null;
  return (
    <>
      <Title
        title={s.name}
        subtitle={s.course + " · " + s.title + " · " + dateLabel(s.submitted)}
        back={[reviews, "Correcciones"]}
      />
      <div className={panel + " max-w-3xl space-y-5"}>
        <h2 className="flex items-center gap-2 font-semibold">
          <FileCheck2 size={18} />
          {resultLabel(s)}
        </h2>
        <Form
          action={pending ? "grade" : "retry"}
          id={s.id}
          submit={s.retry ? "" : pending ? "Publicar nota" : "Habilitar otro intento"}
          secondary={!pending}
          confirm={
            pending ? undefined : "Se conservará la nota anterior y el estudiante podrá volver a entregar."
          }
        >
          {s.answers.map((answer, i) => (
            <div key={i} className="space-y-2 border-t pt-4">
              <h3 className="font-medium">
                {i + 1}. {answer.prompt}
              </h3>
              <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{answer.response}</p>
              {answer.kind === "choice" && (
                <p className={small}>Respuesta correcta · {answer.options[answer.correct]}</p>
              )}
              {answer.kind === "text" && pending ? (
                <Field
                  label={"Puntaje sobre " + answer.points}
                  name={"points" + i}
                  type="number"
                  min={0}
                  max={answer.points}
                  className="max-w-28"
                />
              ) : (
                <Tag active={!!answer.earned}>
                  {answer.earned} / {answer.points} pts
                </Tag>
              )}
            </div>
          ))}
          {pending ? (
            <Notes label="Devolución (opcional)" name="feedback" limit={2000} />
          ) : (
            s.feedback && <p className="whitespace-pre-wrap text-sm">{s.feedback}</p>
          )}
          {s.retry && <p className={small}>Este intento quedó en el historial.</p>}
        </Form>
      </div>
    </>
  );
}

export async function AdminInternships({ id }: { id?: string }) {
  const all = await internships();
  if (!id)
    return (
      <>
        <Title
          title="Pasantías"
          subtitle="Los lugares se asignan por orden de inscripción."
          add={[jobs + "/nuevo", "Nueva pasantía"]}
        />
        {all.length ? (
          <div className={list}>
            {all.map((j) => (
              <Row
                key={j.id}
                href={jobs + "/" + j.id}
                icon={<BriefcaseBusiness size={18} />}
                title={j.title}
                detail={[j.client, dateLabel(j.start), j.location].filter(Boolean).join(" · ")}
                badge={
                  <Tag active={j.published}>
                    {j.published ? "Publicada" : "Cerrada"} · {j.capacity - j.seats}/{j.capacity}
                  </Tag>
                }
              />
            ))}
          </div>
        ) : (
          <Empty title="Todavía no hay pasantías">
            Definí la actividad, el horario y la cantidad de lugares.
          </Empty>
        )}
      </>
    );
  const job = all.find((j) => j.id === id);
  if (!job && id !== "nuevo") notFound();
  const roster = job ? await placements(id) : [];
  return (
    <>
      <Title title={job?.title ?? "Nueva pasantía"} back={[jobs, "Pasantías"]} />
      <div className={job ? split : "max-w-3xl"}>
        <Form action="internship" id={job?.id} submit="Guardar pasantía" className={panel}>
          <Field label="Nombre de la pasantía" name="title" defaultValue={job?.title} />
          <div className={pair}>
            <Field label="Cliente (opcional)" name="client" optional defaultValue={job?.client} />
            <Field label="Lugar de encuentro" name="location" defaultValue={job?.location} />
          </div>
          <Notes label="Tareas y requisitos" value={job?.details} />
          <div className={pair}>
            <Field
              label="Inicio"
              name="start"
              type="datetime-local"
              readOnly={!!roster.length}
              defaultValue={job?.start}
            />
            <Field
              label="Fin"
              name="end"
              type="datetime-local"
              readOnly={!!roster.length}
              defaultValue={job?.end}
            />
          </div>
          <p className={small}>
            Horario de Buenos Aires. {roster.length ? "El horario queda fijo mientras haya inscriptos." : ""}
          </p>
          <Field
            label="Cupos"
            type="number"
            name="capacity"
            min={Math.max(1, roster.length)}
            max={1000}
            defaultValue={job?.capacity ?? 1}
          />
          <Publish label="Abrir inscripciones" value={job?.published} />
          {!!roster.length && (
            <p className={small}>Cerrar la inscripción conserva los lugares ya confirmados.</p>
          )}
        </Form>
        {job && (
          <section className="space-y-3">
            <h2 className="font-semibold">
              Confirmados · {roster.length} de {job.capacity}
            </h2>
            {roster.length ? (
              <div className={list}>
                {roster.map((p) => (
                  <Row
                    key={p.id}
                    href={people + "/" + p.id}
                    title={p.name}
                    detail={[p.email, p.phone, dateLabel(p.registered)].filter(Boolean).join(" · ")}
                  />
                ))}
              </div>
            ) : (
              <Empty title="Sin inscripciones" />
            )}
          </section>
        )}
      </div>
    </>
  );
}
