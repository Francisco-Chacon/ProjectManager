import { CryptoService } from "./crypto.service";

process.env["ENCRYPTION_KEY"] = "abc123def456abc789def012abc34567deadbeefcafebabedeadbeefcafebabe";

describe("CryptoService (real)", () => {
  let crypto: CryptoService;

  beforeEach(() => {
    crypto = new CryptoService();
  });

  it("should encrypt and decrypt a string", () => {
    const original = "sk-secret-api-key-12345";
    const encrypted = crypto.encrypt(original);
    expect(encrypted).toBeInstanceOf(Buffer);
    expect(encrypted.length).toBeGreaterThan(original.length);
    const decrypted = crypto.decrypt(encrypted);
    expect(decrypted).toBe(original);
  });

  it("should produce different ciphertext each time", () => {
    const a = crypto.encrypt("same-value");
    const b = crypto.encrypt("same-value");
    expect(a.toString("hex")).not.toBe(b.toString("hex"));
  });

  it("should mask long values", () => {
    const masked = crypto.mask("sk-abcdefghijklmnop");
    expect(masked).toContain("****");
    expect(masked).not.toContain("abcdefgh");
  });

  it("should mask short values as ****", () => {
    expect(crypto.mask("1234")).toBe("****");
  });
});
