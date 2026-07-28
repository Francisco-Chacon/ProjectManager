import { Injectable, Logger } from "@nestjs/common";
import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";

const UPLOAD_DIR = process.env["UPLOAD_DIR"] || "/tmp/inverai-uploads";

@Injectable()
export class FileUploadService {
  private readonly logger = new Logger(FileUploadService.name);

  constructor() {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      this.logger.log(`Upload dir created: ${UPLOAD_DIR}`);
    }
  }

  save(buffer: Buffer, originalName: string): { filename: string; path: string; size: number } {
    const ext = originalName.split(".").pop() || "bin";
    const hash = crypto.randomBytes(8).toString("hex");
    const filename = `${Date.now()}-${hash}.${ext}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    fs.writeFileSync(filepath, buffer);
    const stats = fs.statSync(filepath);

    return { filename, path: filepath, size: stats.size };
  }

  getPath(filename: string): string {
    return path.join(UPLOAD_DIR, filename);
  }

  exists(filename: string): boolean {
    return fs.existsSync(path.join(UPLOAD_DIR, filename));
  }
}
