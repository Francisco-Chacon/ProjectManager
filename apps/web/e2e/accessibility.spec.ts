import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = [
  { path: "/login", name: "Login" },
  { path: "/register", name: "Register" },
  { path: "/", name: "Home" },
];

test.describe("WCAG 2.1 AA — Accessibility Audit", () => {
  for (const { path, name } of PAGES) {
    test(`${name} (${path}) should have no critical or serious violations`, async ({ page }) => {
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
              `  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes)`,
          )
          .join("\n");
        console.log(`Accessibility violations for ${path}:\n${summary}`);
      }

      expect(violations.length).toBe(0);
    });
  }
});
