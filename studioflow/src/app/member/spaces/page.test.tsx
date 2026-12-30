import { requireMemberContext } from "@/modules/auth/queries";
import MemberSpacesPage from "./page";
import MemberSpaceDetailPage from "./[spaceId]/page";

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw Error(path); } }));
vi.mock("@/modules/auth/queries", () => ({ requireMemberContext: vi.fn() }));

describe("Enlaces anteriores de Espacios", () => {
  const spaceId = "00000000-0000-4000-8000-000000000401";
  const detail = () => MemberSpaceDetailPage({ params: Promise.resolve({ spaceId }) });

  it("lleva al catálogo o al espacio indicado en la reserva", async () => {
    await expect(MemberSpacesPage()).rejects.toEqual(Error("/member/bookings/new"));
    await expect(detail()).rejects.toEqual(Error(`/member/bookings/new?spaceId=${spaceId}`));
  });

  it("exige el acceso de miembro antes de redirigir", async () => {
    vi.mocked(requireMemberContext).mockRejectedValueOnce(Error("/login")).mockRejectedValueOnce(Error("/login"));
    await expect(MemberSpacesPage()).rejects.toEqual(Error("/login"));
    await expect(detail()).rejects.toEqual(Error("/login"));
  });
});
