import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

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

  constructor(private readonly prisma: PrismaService) {}

  async getSmtpConfig(orgId: string): Promise<SmtpConfig | null> {
    const getVal = async (group: string, key: string) => {
      const s = await this.prisma.systemSetting.findUnique({
        where: { organizationId_group_key: { organizationId: orgId, group, key } },
      });
      return s?.value ?? null;
    };

    const host = await getVal("email", "host");
    const port = await getVal("email", "port");
    const user = await getVal("email", "username");
    const pass = await getVal("email", "password");
    if (!host || !port || !user || !pass) return null;

    const ssl = await getVal("email", "ssl");
    const auth = await getVal("email", "auth");
    const fromName = await getVal("email", "from_name");
    const fromEmail = await getVal("email", "from_email");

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
      secure: config.ssl,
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
