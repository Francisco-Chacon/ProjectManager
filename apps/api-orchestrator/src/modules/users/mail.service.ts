import { Injectable, Logger } from "@nestjs/common";
import { SettingsService } from "../settings/settings.service";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  ssl: boolean;
  auth: boolean;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly settings: SettingsService) {}

  async getSmtpConfig(orgId: string): Promise<SmtpConfig | null> {
    const host = await this.settings.getRawValue(orgId, "email", "host");
    const port = await this.settings.getRawValue(orgId, "email", "port");
    const user = await this.settings.getRawValue(orgId, "email", "username");
    const pass = await this.settings.getRawValue(orgId, "email", "password");
    if (!host || !port || !user || !pass) return null;

    const ssl = await this.settings.getRawValue(orgId, "email", "ssl");
    const auth = await this.settings.getRawValue(orgId, "email", "auth");
    const fromName = await this.settings.getRawValue(orgId, "email", "from_name");
    const fromEmail = await this.settings.getRawValue(orgId, "email", "from_email");

    return {
      host, port: parseInt(port), user, pass,
      ssl: ssl === "true", auth: auth !== "false",
      fromName: fromName || "InverAI",
      fromEmail: fromEmail || user,
    };
  }

  async sendHtml(
    orgId: string,
    to: string,
    subject: string,
    html: string,
  ): Promise<void> {
    const config = await this.getSmtpConfig(orgId);
    if (!config) {
      this.logger.warn(`SMTP not configured for org ${orgId}, email not sent to ${to}`);
      return;
    }

    const { default: nodemailer } = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.ssl || config.port === 465,
      auth: config.auth ? { user: config.user, pass: config.pass } : undefined,
    });

    await transporter.sendMail({
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to,
      subject,
      html,
    });

    this.logger.log(`Email sent to ${to}: ${subject}`);
  }
}
