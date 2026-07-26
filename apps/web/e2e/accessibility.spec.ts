import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PUBLIC_PAGES = [
  { path: "/login", name: "Login" },
  { path: "/", name: "Home / Redirección" },
  { path: "/auth/change-password", name: "Cambiar contraseña" },
];

const AUTH_REDIRECT_PAGES = [
  { path: "/dashboard", name: "Dashboard" },
  { path: "/chat", name: "Chat" },
  { path: "/tasks", name: "Tareas" },
  { path: "/requirements", name: "Requerimientos" },
  { path: "/pull-requests", name: "Pull Requests" },
  { path: "/repositories", name: "Repositorios" },
  { path: "/notifications", name: "Notificaciones" },
  { path: "/activity", name: "Actividad" },
  { path: "/admin/users", name: "Admin Usuarios" },
  { path: "/admin/roles", name: "Admin Roles" },
  { path: "/admin/projects", name: "Admin Proyectos" },
  { path: "/admin/organizations", name: "Admin Organizaciones" },
  { path: "/admin/repositories", name: "Admin Repositorios" },
  { path: "/admin/providers", name: "Admin Proveedores" },
  { path: "/admin/skills", name: "Admin Skills" },
  { path: "/admin/components", name: "Admin Componentes" },
  { path: "/admin/budgets", name: "Admin Presupuestos" },
  { path: "/admin/settings", name: "Admin Configuración" },
  { path: "/admin/audit", name: "Admin Auditoría" },
];

const ALL_PAGES = [...PUBLIC_PAGES, ...AUTH_REDIRECT_PAGES];

test.describe("WCAG 2.1 AA — Auditoría de Accesibilidad", () => {
  for (const { path, name } of ALL_PAGES) {
    test(`${name} (${path}) — sin violaciones críticas o serias`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      const violations = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );

      if (violations.length > 0) {
        const summary = violations
          .map(
            (v) =>
              `  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodos) — ${v.nodes.map((n) => n.html).join(", ")}`,
          )
          .join("\n");
        console.log(`Violaciones de accesibilidad para ${path}:\n${summary}`);
      }

      expect(violations.length).toBe(0);
    });
  }
});
