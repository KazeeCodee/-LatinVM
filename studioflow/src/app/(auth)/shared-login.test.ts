import { beforeEach, expect, it, vi } from "vitest";
import { loginAction, resetPasswordAction } from "./actions";

const mocks = vi.hoisted(() => ({
  profile: vi.fn(), signOut: vi.fn(), updateUser: vi.fn(), getClaims: vi.fn(),
  mark: vi.fn(), audit: vi.fn(),
}));
vi.mock("@/modules/auth/queries", () => ({ getProfileByUserId: mocks.profile }));
vi.mock("next/navigation", () => ({ redirect(path: string) { throw new Error("goto " + path); } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/rate-limit", () => ({ appRateLimitStore: {}, consumeRateLimit: async () => ({ allowed:true }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: {
    getUser: async () => ({ data:{user:{id:"abc"}} }),
    signInWithPassword: async () => ({data:{user:{id:"abc"}}}),
    getClaims: mocks.getClaims, signOut: mocks.signOut, updateUser: mocks.updateUser,
  } }),
}));
vi.mock("@/lib/db", () => ({getDb: () => ({
  update: () => ({ set: mocks.mark }), insert: () => ({ values: mocks.audit }),
})}));

const profile = {id:"abc", role:"student",status:"active",dualAccess:true};
const first = { ...profile, mustChangePassword:true, passwordExpiresAt:new Date(Date.now()+86400000) };
const expired = {...first, passwordExpiresAt:new Date(0)};

function data() {
  const form=new FormData();
  form.set("email","test@example.invalid");
  form.set("password","example-password");
  form.set("confirmPassword","example-password");
  return form;
}

beforeEach(()=>{
  vi.clearAllMocks();
  mocks.profile.mockResolvedValue(profile);
  mocks.mark.mockReturnValue({where:vi.fn()});
  mocks.updateUser.mockResolvedValue({error:null});
});

it.each([["student", "/estudiante"], ["member", "/member"]])("conserva el inicio de %s al sumar el otro acceso", async (role, home) => {
  mocks.profile.mockResolvedValue({ ...profile, role });
  await expect(loginAction(data())).rejects.toThrow("goto " + home);
});

it("exige reemplazar la contraseña temporal incluso si se pidió una ruta interna",async()=>{
  mocks.profile.mockResolvedValue(first);
  const form=data();
  form.set("next","/member/bookings");
  await expect(loginAction(form)).rejects.toThrow("goto /reset-password?first=1");
  await expect(resetPasswordAction(form)).rejects.toThrow("goto /estudiante");
  expect(mocks.mark).toHaveBeenCalledWith(expect.objectContaining({mustChangePassword:false,passwordExpiresAt:null}));
  expect(mocks.signOut).toHaveBeenCalledWith({scope:"others"});
});

it("no acepta una clave vencida desde una pestaña abierta, pero sí la recuperación",async()=>{
  mocks.profile.mockResolvedValue(expired);
  await expect(loginAction(data())).rejects.toThrow("goto /forgot-password?expired=1");
  const claims=(method:string)=>({data:{claims:{sub:"abc",amr:[{method}]}}});
  mocks.getClaims.mockResolvedValueOnce(claims("password")).mockResolvedValueOnce(claims("recovery"));
  await expect(resetPasswordAction(data())).rejects.toThrow("goto /forgot-password?expired=1");
  expect(mocks.updateUser).not.toHaveBeenCalled();
  await expect(resetPasswordAction(data())).rejects.toThrow("goto /estudiante");
});

it("conserva la obligación de cambio si Auth rechaza la clave definitiva",async()=>{
  mocks.profile.mockResolvedValue(first);
  mocks.updateUser.mockResolvedValue({error:{code:"same_password"}});
  await expect(resetPasswordAction(data())).rejects.toThrow("goto /reset-password?error=update_failed");
  expect(mocks.mark).not.toHaveBeenCalled();
});
