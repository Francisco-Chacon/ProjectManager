import { AudioService } from "./audio.service";
import { UnsupportedMediaTypeException, PayloadTooLargeException } from "@nestjs/common";

describe("AudioService", () => {
  let service: AudioService;

  beforeAll(() => {
    service = new AudioService({ getRawValue: async () => "" } as any);
  });

  describe("validateFile", () => {
    it("should accept valid audio/mpeg", () => {
      expect(() => service.validateFile("audio/mpeg", 1000)).not.toThrow();
    });

    it("should accept valid audio/wav", () => {
      expect(() => service.validateFile("audio/wav", 1000)).not.toThrow();
    });

    it("should reject unsupported MIME type", () => {
      expect(() => service.validateFile("video/mp4", 1000)).toThrow(UnsupportedMediaTypeException);
    });

    it("should reject files over 25MB", () => {
      expect(() => service.validateFile("audio/mpeg", 26 * 1024 * 1024)).toThrow(PayloadTooLargeException);
    });

    it("should accept files at exactly 25MB", () => {
      expect(() => service.validateFile("audio/ogg", 25 * 1024 * 1024)).not.toThrow();
    });
  });
});
