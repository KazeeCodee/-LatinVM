import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { base } from "@/modules/academy/domain";
import { academyUser } from "@/modules/academy/queries";
import { Notice } from "@/modules/academy/ui";
import { AdminSubscriptions } from "@/modules/mercadopago/views";
import { AdminCourses, AdminStudents, AdminReviews, AdminInternships } from "@/modules/academy/admin";

export const metadata = { title: "Formación" };

export default async function Formation({
  params,
  searchParams,
}: {
  params: Promise<{ ruta?: string[] }>;
  searchParams: Promise<{ ok?: string; q?: string }>;
}) {
  await academyUser(true);
  const { ruta = [] } = await params;
  if (!ruta.length) redirect(base + "/cursos");
  const [area, id, lesson] = ruta;
  const { ok, q } = await searchParams;
  if (
    ruta.length > 3 ||
    (area !== "cursos" && lesson) ||
    ruta.slice(1).some((id) => id !== "nuevo" && !z.uuid().safeParse(id).success) ||
    (id === "nuevo" && lesson)
  )
    notFound();
  const query = typeof q === "string" ? q.slice(0, 100) : "";
  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <Notice ok={typeof ok === "string" ? ok : undefined} />
      {area === "cursos" ? (
        <AdminCourses id={id} lessonId={lesson} />
      ) : area === "estudiantes" ? (
        <AdminStudents id={id} query={query} />
      ) : area === "correcciones" && id !== "nuevo" ? (
        <AdminReviews id={id} />
      ) : area === "pasantias" ? (
        <AdminInternships id={id} />
      ) : area === "masterclasses" ? (
        <AdminInternships id={id} kind="masterclass" />
      ) : area === "suscripciones" && !id ? (
        <AdminSubscriptions query={query} />
      ) : (
        notFound()
      )}
    </div>
  );
}
