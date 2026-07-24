import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { MinioAdapter } from "./minio.adapter";

void describe("MinioAdapter", () => {
  void it("constructs with default options", () => {
    const adapter = new MinioAdapter();
    assert.ok(adapter instanceof MinioAdapter);
  });

  void it("constructs with custom options", () => {
    const adapter = new MinioAdapter({
      endpoint: "minio.example.com",
      port: 9000,
      accessKey: "my-access",
      secretKey: "my-secret",
      useSSL: true,
      defaultBucket: "test-bucket",
    });
    assert.ok(adapter instanceof MinioAdapter);
  });

  void it("rejects upload with empty content", async () => {
    const adapter = new MinioAdapter({ endpoint: "0.0.0.0", port: 1 });
    const result = await adapter.upload(
      "test/file.txt",
      Buffer.from(""),
      "text/plain" as never,
      {} as never,
      "corr-1" as never,
    );
    assert.strictEqual(result.ok, false);
  });
});
