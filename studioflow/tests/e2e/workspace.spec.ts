import { test } from "@playwright/test";
import { createStudioFlowTestKit } from "./support/studioflow-testkit";
import { verifyWorkspace } from "./support/verify-workspace";

test("el menú y la barra quedan fijos al navegar en escritorio y móvil", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const kit = await createStudioFlowTestKit(testInfo);
  try {
    const admin = await kit.createStaffUser({ role: "admin" });
    await kit.login(page, admin.email, admin.password);
    await verifyWorkspace(page);
  } finally {
    await kit.cleanup();
  }
});
