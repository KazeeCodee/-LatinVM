import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveAcademy } from "./actions";
import { Catalog } from "./catalog";
import type { CatalogCourse } from "./domain";

vi.mock("./actions", () => ({ saveAcademy: vi.fn() }));

const courses: CatalogCourse[] = [
  {
    id: "first",
    title: "Mezcla",
    summary: "Procesamiento de audio",
    subscribed: false,
    syllabus: [{ title: "Compresión", opens: "2027-01-12T18:00" }],
  },
  {
    id: "second",
    title: "Grabación",
    summary: "Voces",
    subscribed: true,
    syllabus: [],
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Explorar cursos", () => {
  it("separa un catálogo vacío de una búsqueda sin resultados", () => {
    const { rerender } = render(<Catalog items={[]} />);
    expect(screen.getByText("Todavía no hay cursos disponibles")).toBeVisible();
    rerender(<Catalog items={courses} />);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "batería" } });
    expect(screen.queryByRole("article")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver todos los cursos" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("busca por tema sin tildes y muestra la apertura de una clase sin enlazar el material", () => {
    render(<Catalog items={courses} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " COMPRESION " } });
    const card = within(screen.getByRole("article"));
    expect(card.getByRole("heading")).toHaveTextContent("Mezcla");
    fireEvent.click(card.getByText("Ver temario"));
    expect(card.getByText(/12\/01\/2027 · 18:00/)).toBeVisible();
    expect(card.queryByRole("link")).toBeNull();
  });

  it("abre los cursos elegidos y solo envía el identificador del curso al inscribirse", async () => {
    vi.mocked(saveAcademy).mockResolvedValueOnce({ error: "El plan cambió" });
    render(<Catalog items={courses} />);
    expect(screen.getByRole("link", { name: "Ir al curso" })).toHaveAttribute(
      "href",
      "/estudiante/cursos/second",
    );
    fireEvent.click(screen.getByRole("button", { name: "Inscribirme" }));
    await waitFor(() => expect(saveAcademy).toHaveBeenCalledTimes(1));
    expect(Object.fromEntries(vi.mocked(saveAcademy).mock.calls[0][0])).toEqual({
      action: "subscribe",
      id: "first",
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("El plan cambió");
  });
});
