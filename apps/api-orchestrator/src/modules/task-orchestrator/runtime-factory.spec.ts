import { createRuntimeAdapter, getRuntimeEntry } from "./runtime-factory";

describe("runtime-factory", () => {
  describe("createRuntimeAdapter", () => {
    it("returns an adapter for opencode", () => {
      const adapter = createRuntimeAdapter("opencode");
      expect(adapter).not.toBeNull();
      expect(typeof adapter!.executeTask).toBe("function");
      expect(typeof adapter!.cancelTask).toBe("function");
      expect(typeof adapter!.getStatus).toBe("function");
      expect(typeof adapter!.registerRuntime).toBe("function");
      expect(typeof adapter!.verifyRuntime).toBe("function");
    });

    it("returns null for unknown runtime", () => {
      const adapter = createRuntimeAdapter("nonexistent-runtime");
      expect(adapter).toBeNull();
    });

    it("returns null for empty string", () => {
      const adapter = createRuntimeAdapter("");
      expect(adapter).toBeNull();
    });
  });

  describe("getRuntimeEntry", () => {
    it("returns the registry entry for opencode", () => {
      const entry = getRuntimeEntry("opencode");
      expect(entry).toBeDefined();
      expect(entry!.name).toBe("OpenCode");
      expect(entry!.version).toBe("v0.8.0");
      expect(entry!.status).toBe("approved");
      expect(entry!.isPrimary).toBe(true);
    });

    it("returns the registry entry for hermes", () => {
      const entry = getRuntimeEntry("hermes");
      expect(entry).toBeDefined();
      expect(entry!.name).toBe("Hermes Agent");
      expect(entry!.status).toBe("pending");
    });

    it("returns undefined for unknown runtime", () => {
      const entry = getRuntimeEntry("unknown-runtime");
      expect(entry).toBeUndefined();
    });
  });
});
