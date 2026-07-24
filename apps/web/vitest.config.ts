import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**"],
    passWithNoTests: true,
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    testTransformMode: {
      web: [".tsx", ".jsx"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  esbuild: {
    jsxImportSource: "react",
  },
});
