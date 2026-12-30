import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminInternships, AdminStudents } from "./admin";
import { events } from "./agenda";
import { includesActivity, type Internship, type Student } from "./domain";
import { Classroom, Opportunities, StudentProfile } from "./student";

const data = vi.hoisted(() => ({
  student: vi.fn(),
  internships: vi.fn(),
  lessons: vi.fn(),
  catalogCourses: vi.fn(),
}));
vi.mock("./actions", () => ({ saveAcademy: vi.fn() }));
vi.mock("./queries", () => ({
  ...data,
  subscriptions: () => [],
  assignments: () => [],
  submissions: () => [],
  courses: () => [],
  planLabel: () => "Plan",
}));

const full: Student = {
  id: "s",
  name: "Eva",
  email: "eva@example.com",
  phone: null,
  status: "active",
  plan: "Suscripción",
  start: "2026-05-01",
  end: null,
  active: true,
  all_courses: true,
  billing_mode: "subscription",
  paid_tier: "full",
  paid_until: "2099-02-02T06:00:00.000Z",
};
const base: Student = { ...full, paid_tier: "base" };
const manual: Student = {
  ...full,
  billing_mode: "manual",
  paid_tier: null,
  paid_until: null,
  plan: "Convenio",
};
const unpaid: Student = { ...full, active: false, paid_tier: null, paid_until: null };
const job: Internship = {
  id: "m",
  title: "Producción en vivo",
  client: "Sol",
  location: "Estudio A",
  details: "Práctica",
  start: "2099-01-15T10:00",
  end: "2099-01-15T11:00",
  kind: "masterclass",
  registered: false,
  capacity: 5,
  seats: 2,
  published: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  data.internships.mockResolvedValue([]);
});

describe("Modalidad de acceso", () => {
  it("propone suscripción y solo muestra los controles manuales al elegir esa opción", async () => {
    render(await AdminStudents({ id: "nuevo", query: "" }));
    expect(screen.getByRole("radio", { name: /Mercado Pago/ })).toBeChecked();
    expect(screen.getByText(/Base ·/)).toHaveTextContent("9.900");
    expect(screen.getByText(/Full ·/)).toHaveTextContent("49.900");
    expect(screen.queryByLabelText("Nombre del plan")).toBeNull();
    expect(screen.queryByLabelText("Hasta (opcional)")).toBeNull();
    expect(screen.queryByLabelText("Cursos incluidos en el plan")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Acceso manual" }));
    expect(screen.getByLabelText("Nombre del plan")).toBeVisible();
    expect(screen.getByLabelText("Hasta (opcional)")).toBeVisible();
  });

  it("conserva la modalidad existente y solo permite configurar vigencia manual", async () => {
    data.student.mockResolvedValueOnce(full).mockResolvedValueOnce(manual);
    const { rerender } = render(await AdminStudents({ id: "s", query: "" }));
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByLabelText("Nombre del plan")).toBeNull();
    expect(screen.getByRole("link", { name: /Ver suscripciones/ })).toHaveAttribute(
      "href",
      "/admin/formacion/suscripciones",
    );
    rerender(await AdminStudents({ id: "s", query: "" }));
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByLabelText("Nombre del plan")).toHaveValue("Convenio");
  });

  it("mantiene el perfil y exige activación antes de cargar el aula", async () => {
    const { rerender } = render(await Classroom({ person: unpaid, area: "explorar" }));
    expect(screen.getByRole("link", { name: "Elegir mi plan" })).toHaveAttribute("href", "/estudiante/plan");
    expect(data.catalogCourses).not.toHaveBeenCalled();
    rerender(await StudentProfile({ person: base }));
    expect(screen.getByText(/02\/02\/2099 · 03:00/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver mi plan" })).toHaveAttribute("href", "/estudiante/plan");
  });
});

describe("Actividades presenciales", () => {
  it("reserva las masterclasses para Full y conserva las pasantías manuales", () => {
    expect(includesActivity(manual, "internship")).toBe(true);
    expect(includesActivity(manual, "masterclass")).toBe(false);
    for (const kind of ["masterclass", "internship"] as const) {
      expect(includesActivity(base, kind)).toBe(false);
      expect(includesActivity(full, kind)).toBe(true);
      expect(includesActivity({ ...full, active: false }, kind)).toBe(false);
    }
  });

  it("separa las convocatorias Full de las inscripciones previas y permite cancelarlas", async () => {
    const previous = { ...job, id: "prev", title: "Taller confirmado", registered: true };
    data.internships.mockResolvedValue([previous, job]);
    const { rerender } = render(await Opportunities({ person: base, kind: "masterclass" }));
    expect(screen.queryByText(job.title)).toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar inscripción" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver mi plan" })).toHaveAttribute("href", "/estudiante/plan");
    rerender(await Opportunities({ person: full, kind: "masterclass" }));
    expect(data.internships).toHaveBeenCalledWith(full, "masterclass");
    expect(screen.getByText(job.title)).toBeVisible();
    expect(screen.getByRole("button", { name: "Inscribirme" })).toBeVisible();
    expect(events([], [previous, job])).toEqual([
      expect.objectContaining({
        title: previous.title,
        href: "/estudiante/masterclasses",
        type: "Masterclass presencial",
      }),
    ]);
  });

  it("pide sede y vacantes al crear una masterclass", async () => {
    render(await AdminInternships({ id: "nuevo", kind: "masterclass" }));
    expect(data.internships).toHaveBeenCalledWith(undefined, "masterclass");
    expect(screen.getByLabelText("Sede y dirección")).toBeRequired();
    expect(screen.getByLabelText("Vacantes")).toBeRequired();
    expect(screen.getByRole("button", { name: "Guardar masterclass" })).toBeVisible();
    expect(screen.queryByText(/pasantía/i)).toBeNull();
  });
});
