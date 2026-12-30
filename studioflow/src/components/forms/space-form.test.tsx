import { fireEvent, render, screen } from "@testing-library/react";
import { SpaceForm } from "@/components/forms/space-form";

describe("SpaceForm", () => {
  it("parte de dos horas y prohíbe una hora al crear un espacio", () => {
    render(<SpaceForm />);
    const minimum = screen.getByLabelText(/reserva mínima/i);
    const maximum = screen.getByLabelText(/reserva máxima/i);
    expect(minimum).toHaveValue(2);
    expect(minimum).toHaveAttribute("min", "2");
    expect(maximum).toHaveAttribute("min", "2");
    fireEvent.change(minimum, { target: { value: "1" } });
    expect(minimum).toBeInvalid();
  });

  it.each([[1, 2], [3, 3]])("ajusta el mínimo de %s a %s horas al editar", (configured, expected) => {
    render(<SpaceForm defaultValues={{ minBookingHours: configured, hourlyQuotaCost: 2 }} />);
    const minimum = screen.getByLabelText(/reserva mínima/i);
    const maximum = screen.getByLabelText(/reserva máxima/i);
    expect(minimum).toHaveValue(expected);
    expect(maximum).toHaveAttribute("min", String(expected));
    fireEvent.change(minimum, { target: { value: "4" } });
    expect(screen.getByText(/una reserva de 4 horas descuenta 8 horas/i)).toBeInTheDocument();
    fireEvent.change(maximum, { target: { value: "3" } });
    expect(maximum).toBeInvalid();
  });

  it("prioriza subida de imagen real y conserva la referencia actual en edicion", () => {
    render(
      <SpaceForm
        defaultValues={{
          name: "Sala Podcast",
          imageUrl: "https://example-studio.supabase.co/storage/v1/object/public/uploads/spaces/sala/actual.jpg",
          hourlyQuotaCost: 2,
          minBookingHours: 2,
          maxBookingHours: 4,
          availabilityRules: [],
        }}
      />,
    );

    expect(screen.getByLabelText(/subir imagen/i)).toHaveAttribute("type", "file");
    expect(screen.getByLabelText(/subir imagen/i)).toHaveAttribute(
      "accept",
      "image/jpeg,image/jpg,image/png,image/gif,image/webp",
    );
    expect(screen.getByLabelText(/eliminar imagen actual/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/imagen principal/i)).not.toBeInTheDocument();
  });

  it("muestra todos los rangos existentes del mismo dia al editar", () => {
    render(
      <SpaceForm
        defaultValues={{
          name: "Sala Podcast",
          hourlyQuotaCost: 2,
          minBookingHours: 2,
          maxBookingHours: 4,
          availabilityRules: [
            { dayOfWeek: 1, isActive: true, startTime: "08:00:00", endTime: "12:00:00" },
            { dayOfWeek: 1, isActive: true, startTime: "14:00:00", endTime: "22:00:00" },
          ],
        }}
      />,
    );

    expect(screen.getAllByTestId("availability-range-1")).toHaveLength(2);
    expect(screen.getByDisplayValue("08:00")).toBeInTheDocument();
    expect(screen.getByDisplayValue("14:00")).toBeInTheDocument();
  });
});
