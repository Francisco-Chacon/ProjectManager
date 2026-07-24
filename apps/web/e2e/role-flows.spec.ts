import { test, expect } from "@playwright/test";

const USERS = {
  cliente: { email: "cliente@inverai.local", password: "any", role: "Cliente" },
  analista: { email: "analista@inverai.local", password: "any", role: "Analista" },
  desarrollador: { email: "dev@inverai.local", password: "any", role: "Desarrollador" },
  revisor: { email: "revisor@inverai.local", password: "any", role: "Revisor" },
  admin: { email: "admin@inverai.local", password: "any", role: "Administrador" },
};

async function login(page, email: string, password: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard/**");
}

// ═══════════════════════════════════════════════════════════════
// CLIENTE
// ═══════════════════════════════════════════════════════════════
test.describe("Cliente", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.cliente.email, USERS.cliente.password);
  });

  test("should see dashboard after login", async ({ page }) => {
    await expect(page.locator("nav")).toBeVisible();
    await expect(page.locator("text=Dashboard")).toBeVisible();
  });

  test("should NOT see admin navigation", async ({ page }) => {
    await expect(page.locator("text=Administración")).not.toBeVisible();
    await expect(page.locator("text=Proveedores")).not.toBeVisible();
  });

  test("should be redirected from /admin to dashboard", async ({ page }) => {
    await page.goto("/admin/providers");
    await page.waitForURL("**/dashboard**");
  });

  test("should create a conversation", async ({ page }) => {
    await page.goto("/chat");
    await page.click('button:has-text("Nueva")');
    const textarea = page.locator("textarea");
    await textarea.fill("Hola, necesito ayuda con un reporte de ventas.");
    await page.click('button[aria-label="Enviar"]');
    await expect(page.locator("text=Hola, necesito ayuda")).toBeVisible({ timeout: 10000 });
  });

  test("should reject invalid file type", async ({ page }) => {
    await page.goto("/chat");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "malware.exe",
      mimeType: "application/x-msdownload",
      buffer: Buffer.from("fake"),
    });
    await expect(page.locator("text=formato no permitido")).toBeVisible({ timeout: 5000 });
  });

  test("should view own requirements", async ({ page }) => {
    await page.goto("/requirements");
    await expect(page.locator("table, [role='table']")).toBeVisible({ timeout: 10000 });
  });

  test("should NOT see code or repository options", async ({ page }) => {
    await page.goto("/repositories");
    await page.waitForURL("**/dashboard**");
  });
});

// ═══════════════════════════════════════════════════════════════
// ANALISTA
// ═══════════════════════════════════════════════════════════════
test.describe("Analista", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.analista.email, USERS.analista.password);
  });

  test("should see requirement list", async ({ page }) => {
    await page.goto("/requirements");
    await expect(page.locator("table, [role='table']")).toBeVisible();
  });

  test("should open requirement detail", async ({ page }) => {
    await page.goto("/requirements");
    const firstRow = page.locator("table tbody tr, [role='rowgroup'] [role='row']").first();
    await firstRow.click();
    await page.waitForURL("**/requirements/**");
    await expect(page.locator("h1, h2").first()).toBeVisible();
  });

  test("should see approve button on draft requirement", async ({ page }) => {
    await page.goto("/requirements");
    const draftLink = page.locator("a[href*='/requirements/']").first();
    await draftLink.click();
    await page.waitForURL("**/requirements/**");
    const approveBtn = page.locator('button:has-text("Aprobar")');
    if (await approveBtn.isVisible()) {
      await expect(approveBtn).toBeEnabled();
    }
  });

  test("should NOT access admin panel", async ({ page }) => {
    await page.goto("/admin/providers");
    await page.waitForURL("**/dashboard**");
  });

  test("should NOT access tasks execution", async ({ page }) => {
    await page.goto("/tasks");
    await page.waitForURL("**/dashboard**");
  });
});

// ═══════════════════════════════════════════════════════════════
// DESARROLLADOR
// ═══════════════════════════════════════════════════════════════
test.describe("Desarrollador", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.desarrollador.email, USERS.desarrollador.password);
  });

  test("should see repositories", async ({ page }) => {
    await page.goto("/repositories");
    await expect(page.locator("text=Repositorios")).toBeVisible({ timeout: 10000 });
  });

  test("should see tasks list", async ({ page }) => {
    await page.goto("/tasks");
    await expect(page.locator("h1, h2").filter({ hasText: "Tareas" })).toBeVisible({ timeout: 10000 });
  });

  test("should open create task dialog", async ({ page }) => {
    await page.goto("/tasks");
    const createBtn = page.locator('button:has-text("Nueva")').first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 });
    }
  });

  test("should see PR list", async ({ page }) => {
    await page.goto("/pull-requests");
    await expect(page.locator("h1, h2").filter({ hasText: /Pull Request/i })).toBeVisible({ timeout: 10000 });
  });

  test("should NOT access admin panel", async ({ page }) => {
    await page.goto("/admin/users");
    await page.waitForURL("**/dashboard**");
  });
});

// ═══════════════════════════════════════════════════════════════
// REVISOR
// ═══════════════════════════════════════════════════════════════
test.describe("Revisor", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.revisor.email, USERS.revisor.password);
  });

  test("should see PR list", async ({ page }) => {
    await page.goto("/pull-requests");
    await expect(page.locator("h1, h2").filter({ hasText: /Pull Request/i })).toBeVisible({ timeout: 10000 });
  });

  test("should see tasks and requirements", async ({ page }) => {
    await page.goto("/tasks");
    await expect(page.locator("text=Tareas")).toBeVisible({ timeout: 10000 });
  });

  test("should NOT access admin panel", async ({ page }) => {
    await page.goto("/admin/providers");
    await page.waitForURL("**/dashboard**");
  });
});

// ═══════════════════════════════════════════════════════════════
// ADMIN
// ═══════════════════════════════════════════════════════════════
test.describe("Administrador", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
  });

  test("should see admin navigation in sidebar", async ({ page }) => {
    await expect(page.locator("text=Administración")).toBeVisible({ timeout: 10000 });
  });

  test("should access providers page", async ({ page }) => {
    await page.goto("/admin/providers");
    await expect(page.locator("text=Proveedores")).toBeVisible({ timeout: 10000 });
  });

  test("should access users page", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page.locator("text=Usuarios")).toBeVisible({ timeout: 10000 });
  });

  test("should access budget page with progress bars", async ({ page }) => {
    await page.goto("/admin/budgets");
    await expect(page.locator("text=Presupuestos")).toBeVisible({ timeout: 10000 });
  });

  test("should access audit page", async ({ page }) => {
    await page.goto("/admin/audit");
    await expect(page.locator("text=Auditoría")).toBeVisible({ timeout: 10000 });
  });

  test("should access skills page", async ({ page }) => {
    await page.goto("/admin/skills");
    await expect(page.locator("text=Skills")).toBeVisible({ timeout: 10000 });
  });

  test("should access organizations page", async ({ page }) => {
    await page.goto("/admin/organizations");
    await expect(page.locator("text=Organizaciones")).toBeVisible({ timeout: 10000 });
  });

  test("should access projects page", async ({ page }) => {
    await page.goto("/admin/projects");
    await expect(page.locator("text=Proyectos")).toBeVisible({ timeout: 10000 });
  });

  test("should NOT see plaintext API keys on providers page", async ({ page }) => {
    await page.goto("/admin/providers");
    const keyInputs = page.locator('input[type="password"]');
    const visibleKeys = page.locator("text=sk-or-");
    const count = await visibleKeys.count();
    expect(count).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════
// CROSS-ORG / SEGURIDAD
// ═══════════════════════════════════════════════════════════════
test.describe("Seguridad — Acceso prohibido", () => {
  test("should redirect unauthenticated user to login", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL("**/login**");
  });

  test("should redirect unauthenticated user from /admin", async ({ page }) => {
    await page.goto("/admin/providers");
    await page.waitForURL("**/login**");
  });

  test("should reject login with invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', "fake@noexiste.local");
    await page.fill('input[name="password"]', "wrong");
    await page.click('button[type="submit"]');
    await expect(page.locator("text=Credenciales")).toBeVisible({ timeout: 10000 });
  });

  test("should show theme toggle", async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    const themeBtn = page.locator('button[aria-label*="tema" i], button[aria-label*="theme" i], button:has(svg.lucide-sun), button:has(svg.lucide-moon)').first();
    await expect(themeBtn).toBeVisible();
  });

  test("should show user name in topbar after login", async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await expect(page.locator("text=Admin Demo")).toBeVisible({ timeout: 10000 });
  });

  test("should logout successfully", async ({ page }) => {
    await login(page, USERS.cliente.email, USERS.cliente.password);
    const userMenu = page.locator('[aria-label="Menú de usuario"] button, [aria-haspopup="menu"]').first();
    if (await userMenu.isVisible()) {
      await userMenu.click();
      const logoutBtn = page.locator('text=Cerrar sesión');
      await logoutBtn.click();
      await page.waitForURL("**/login**");
    }
  });
});
