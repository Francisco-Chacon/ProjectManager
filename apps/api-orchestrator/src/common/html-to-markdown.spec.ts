import { normalizeToMarkdown } from "./html-to-markdown";

describe("normalizeToMarkdown", () => {
  it("deja intacto el markdown plano", () => {
    expect(normalizeToMarkdown("# Título\n\n**negrita** y texto")).toBe(
      "# Título\n\n**negrita** y texto",
    );
  });

  it("convierte HTML simple a markdown", () => {
    expect(normalizeToMarkdown("<p><strong>Hola</strong> mundo</p>")).toBe("**Hola** mundo");
  });

  it("convierte tablas HTML a markdown", () => {
    const html = "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>";
    const result = normalizeToMarkdown(html);
    expect(result).toContain("| A | B |");
    expect(result).toContain("| 1 | 2 |");
  });

  it("no rompe con strings vacíos o nulos", () => {
    expect(normalizeToMarkdown("")).toBe("");
    expect(normalizeToMarkdown(null)).toBeNull();
    expect(normalizeToMarkdown(undefined)).toBeUndefined();
  });

  it("si la conversión falla devuelve el original", () => {
    expect(normalizeToMarkdown("texto sin tags")).toBe("texto sin tags");
  });
});