"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateLabel, portal, type CatalogCourse } from "./domain";
import { Form } from "./form";
import { Empty, Tag, grid, panel, small } from "./ui";

function CatalogCard({ course }: { course: CatalogCourse }) {
  const { id, title, summary, subscribed, syllabus } = course;
  return (
    <article className={panel + " flex flex-col gap-4"}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">
          <BookOpen size={19} />
          {syllabus.length ? syllabus.length + (syllabus.length === 1 ? " clase" : " clases") : "Próximamente"}
        </span>
        {subscribed && (
          <Tag active>
            <CheckCircle2 size={14} /> Inscripto
          </Tag>
        )}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold leading-snug">{title}</h2>
        {summary && <p className={small + " whitespace-pre-wrap leading-relaxed"}>{summary}</p>}
      </div>
      {syllabus.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium hover:text-primary">
            Ver temario
            <ChevronDown className="size-4 group-open:rotate-180" />
          </summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm marker:text-muted-foreground">
            {syllabus.map((lesson, i) => (
              <li key={i}>
                {lesson.title}
                {lesson.opens && (
                  <span className={"block " + small}>Desde {dateLabel(lesson.opens)} (Buenos Aires)</span>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className="mt-auto border-t pt-4">
        {subscribed ? (
          <Button variant="outline" asChild className="w-full">
            <Link href={portal + "/cursos/" + id}>
              Ir al curso <ArrowRight />
            </Link>
          </Button>
        ) : (
          <Form action="subscribe" id={id} submit="Inscribirme" className="[&>button]:w-full" />
        )}
      </div>
    </article>
  );
}

const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function Catalog({ items }: { items: CatalogCourse[] }) {
  const [query, setQuery] = useState("");
  const term = normalize(query.trim());
  if (!items.length)
    return (
      <Empty title="Todavía no hay cursos disponibles">
        Cuando el estudio publique cursos para tu plan, vas a poder elegirlos acá.
      </Empty>
    );
  const matches = !term
    ? items
    : items.filter((c) =>
        normalize([c.title, c.summary, ...c.syllabus.map((l) => l.title)].join(" ")).includes(term),
      );
  return (
    <>
      {items.length > 1 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            className="pl-9"
            aria-label="Buscar cursos"
            placeholder="Buscar por curso o tema"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {matches.length ? (
        <div className={grid}>
          {matches.map((course) => (
            <CatalogCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <Empty title="No encontramos cursos con esa búsqueda">
          <Button variant="link" onClick={() => setQuery("")}>
            Ver todos los cursos
          </Button>
        </Empty>
      )}
    </>
  );
}
