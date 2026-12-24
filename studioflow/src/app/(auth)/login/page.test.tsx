import { render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import LoginPage from "@/app/(auth)/login/page";

describe("LoginPage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("deshabilita las credenciales y la recuperación en la vista previa local", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STUDIOFLOW_LOCAL", "true");
    vi.stubEnv("APP_URL", "http://localhost:4174");
    vi.stubEnv("CI", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    render(await LoginPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("status")).toHaveTextContent("Vista previa local");
    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(screen.getByLabelText("Contraseña")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ingresar a LatinVM" })).toBeDisabled();
    expect(screen.queryByText("Olvidé mi contraseña")).not.toBeInTheDocument();
  });

  it("identifica el estudio y permite volver a la web de LatinVM", async () => {
    render(
      await LoginPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getAllByRole("img", { name: "LatinVM" })).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Volver a la web de LatinVM" })).toHaveAttribute(
      "href", process.env.LATINVM_SITE_URL || "https://www.latinvm.com/",
    );
    expect(
      screen.getByRole("heading", {
        name: "Tu agenda en LatinVM",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ingresá a tu cuenta" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Usá el email y la contraseña de tu cuenta del estudio.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Ingresar a LatinVM",
      }),
    ).toBeEnabled();
    expect(
      screen.queryByText(/administrador de tu cuenta/i),
    ).not.toBeInTheDocument();
  });
});
