import { notFound } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { academyUser, student } from "@/modules/academy/queries";
import { Notice } from "@/modules/academy/ui";
import { Classroom, StudentProfile, Opportunities } from "@/modules/academy/student";
import { StudentPlan } from "@/modules/mercadopago/views";

export const metadata = { title: "Aula virtual" };

export default async function StudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ ruta?: string[] }>;
  searchParams: Promise<{ ok?: string; mes?: string; notice?: string }>;
}) {
  const profile = await academyUser(false);
  const person = await student(profile.id);
  const { ruta = [] } = await params;
  const { ok, mes, notice } = await searchParams;
  const [area, id, lesson] = ruta;
  if (
    ruta.length > 3 ||
    (area !== "cursos" && id) ||
    ruta.slice(1).some((key) => !z.uuid().safeParse(key).success)
  )
    notFound();
  return (
    <AppShell role="student" dualAccess={profile.dualAccess} user={{ name: person.name, email: person.email }}>
      <div className="space-y-5 [overflow-wrap:anywhere]">
        <Notice ok={typeof ok === "string" ? ok : undefined} />
        {area === "perfil" ? (
          <StudentProfile person={person} />
        ) : area === "plan" ? (
          <StudentPlan person={person} notice={typeof notice === "string" ? notice : undefined} />
        ) : area === "masterclasses" ? (
          <Opportunities person={person} kind="masterclass" />
        ) : area === "pasantias" ? (
          <Opportunities person={person} />
        ) : !area || area === "cursos" || area === "agenda" || area === "explorar" ? (
          <Classroom person={person} area={area} id={id} lessonId={lesson} month={mes} />
        ) : (
          notFound()
        )}
      </div>
    </AppShell>
  );
}
