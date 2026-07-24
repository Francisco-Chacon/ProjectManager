import { describe, it, beforeEach, afterEach } from "node:test";
import { strict as assert } from "node:assert";
import { EnvSecretManager } from "./env-secret-manager";

const SECRET_PREFIX = "INVERAI_SECRET_";

const KEYS_TO_CLEAN: string[] = [];

function setEnv(envName: string, value: string): void {
  process.env[envName] = value;
  KEYS_TO_CLEAN.push(envName);
}

void describe("EnvSecretManager", () => {
  beforeEach(() => {
    KEYS_TO_CLEAN.length = 0;
  });

  afterEach(() => {
    for (const key of KEYS_TO_CLEAN) {
      delete process.env[key];
    }
  });

  void it("returns ok:false when secret not found", async () => {
    const manager = new EnvSecretManager();
    const result = await manager.getSecret("never/set/key", undefined, "corr-1" as never);
    assert.strictEqual(result.ok, false);
    if (!result.ok) {
      assert.ok(result.error.message.includes("not found"));
    }
  });

  void it("reads secret from INVERAI_SECRET_ env vars by path", async () => {
    setEnv(`${SECRET_PREFIX}GITHUB_TOKEN`, "ghp_token_123");
    const manager = new EnvSecretManager();
    const result = await manager.getSecret("github/token", undefined, "corr-1" as never);
    assert.strictEqual(result.ok, true);
    if (result.ok) {
      assert.strictEqual(result.value, "ghp_token_123");
    }
  });

  void it("supports pathToEnvMap for custom env mapping", async () => {
    setEnv("MY_CUSTOM_VAR", "custom-value-456");
    const manager = new EnvSecretManager({
      pathToEnvMap: { "api/key": "MY_CUSTOM_VAR" },
    });
    const result = await manager.getSecret("api/key", undefined, "corr-2" as never);
    assert.strictEqual(result.ok, true);
    if (result.ok) {
      assert.strictEqual(result.value, "custom-value-456");
    }
  });

  void it("describes a known secret", async () => {
    setEnv(`${SECRET_PREFIX}DB_PASSWORD`, "s3cret");
    const manager = new EnvSecretManager();
    const desc = await manager.describeSecret("db/password", "corr-3" as never);
    assert.strictEqual(desc.ok, true);
    if (desc.ok) {
      assert.strictEqual(desc.value.path, "db/password");
      assert.strictEqual(desc.value.isActive, true);
    }
  });

  void it("lists secrets by prefix", async () => {
    setEnv(`${SECRET_PREFIX}STRIPE_KEY`, "sk_test_xxx");
    setEnv(`${SECRET_PREFIX}STRIPE_WEBHOOK`, "whsec_yyy");
    const manager = new EnvSecretManager();
    const result = await manager.listSecrets("stripe", "corr-4" as never);
    assert.strictEqual(result.ok, true);
    if (result.ok) {
      assert.strictEqual(result.value.length, 2);
      const paths = result.value.map((d) => d.path).sort();
      assert.deepStrictEqual(paths, ["stripe/key", "stripe/webhook"]);
    }
  });

  void it("rotate marks cache entry and increments version", async () => {
    const manager = new EnvSecretManager();
    manager["secrets"].set("api/key", { value: "cached-value", version: 1, active: true });
    const rot = await manager.rotateSecret("api/key", "corr-5" as never);
    assert.strictEqual(rot.ok, true);
    if (rot.ok) {
      assert.strictEqual(rot.value.oldVersion, 1);
      assert.strictEqual(rot.value.newVersion, 2);
      assert.strictEqual(rot.value.success, true);
    }
  });

  void it("revoke removes the secret from cache only", async () => {
    setEnv(`${SECRET_PREFIX}TEST_SECRET`, "shhh");
    const manager = new EnvSecretManager();
    await manager.revokeSecret("test/secret", "corr-6" as never);
    const cached = manager["secrets"].get("test/secret");
    assert.strictEqual(cached, undefined);
  });
});
