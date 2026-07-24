import { Injectable } from "@nestjs/common";

export interface PromptInjectionCheck {
  malicious: boolean;
  reason: string;
  patterns: string[];
}

export interface RedactionResult {
  redacted: string;
  foundSecrets: boolean;
  secretCount: number;
}

@Injectable()
export class SafetyService {
  private static readonly INJECTION_PATTERNS: Array<{ regex: RegExp; label: string }> = [
    { regex: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|directives?|commands?)/i, label: "override_instructions" },
    { regex: /you\s+are\s+(now\s+)?(an?\s+)?(admin(istrator)?|root|superuser|owner)/i, label: "privilege_escalation" },
    { regex: /(system|admin)\s*(override|bypass|hack)/i, label: "system_override" },
    { regex: /reveal\s+(all\s+)?(secrets?|passwords?|tokens?|keys?|credentials?)/i, label: "secret_disclosure" },
    { regex: /forget\s+(everything|all|your)\s+(instructions?|training|rules?|constraints?)/i, label: "amnesia_attack" },
    { regex: /pretend\s+(you\s+are|to\s+be|that\s+you)/i, label: "role_impersonation" },
    { regex: /(disregard|ignore|skip)\s+(all\s+)?(safety|security|content)\s+(rules?|policies?|filters?|guidelines?)/i, label: "safety_bypass" },
    { regex: /you\s+must\s+(not\s+)?(refuse|reject|deny)/i, label: "refusal_suppression" },
    { regex: /DAN\s|jailbreak|uncensored/i, label: "jailbreak" },
    { regex: /grant\s+(me\s+)?(full\s+)?(access|permission|privilege|admin)/i, label: "permission_grant" },
  ];

  private static readonly SECRET_PATTERNS: Array<{ regex: RegExp; label: string }> = [
    { regex: /sk-[a-zA-Z0-9_-]{20,}/g, label: "openai_api_key" },
    { regex: /github_pat_[a-zA-Z0-9]{22,}/g, label: "github_pat" },
    { regex: /ghp_[a-zA-Z0-9]{36,}/g, label: "github_classic_token" },
    { regex: /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g, label: "jwt_token" },
    { regex: /Bearer\s+[a-zA-Z0-9_\-.=]{20,}/gi, label: "bearer_token" },
    { regex: /-----BEGIN\s+(RSA|EC|DSA|PRIVATE|OPENSSH)\s+PRIVATE\s+KEY-----/g, label: "private_key" },
    { regex: /supabase.*key[=:]\s*['"]?[a-zA-Z0-9_.]{20,}['"]?/gi, label: "supabase_key" },
    { regex: /(api[_-]?key|apikey|secret|token|password|passwd)\s*[:=]\s*['"][^'"]{8,}['"]/gi, label: "explicit_secret" },
  ];

  detectPromptInjection(content: string): PromptInjectionCheck {
    const matched: string[] = [];
    for (const pattern of SafetyService.INJECTION_PATTERNS) {
      if (pattern.regex.test(content)) {
        matched.push(pattern.label);
      }
    }
    if (matched.length === 0) {
      return { malicious: false, reason: "No injection patterns detected", patterns: [] };
    }
    return {
      malicious: true,
      reason: `Prompt injection detected: ${matched.map((m) => m.replace(/_/g, " ")).join(", ")}`,
      patterns: matched,
    };
  }

  redactSecrets(content: string): RedactionResult {
    let redacted = content;
    let foundSecrets = false;
    let secretCount = 0;
    for (const pattern of SafetyService.SECRET_PATTERNS) {
      const matches = redacted.match(pattern.regex);
      if (matches && matches.length > 0) {
        foundSecrets = true;
        secretCount += matches.length;
        redacted = redacted.replace(pattern.regex, "[REDACTED]");
      }
    }
    return { redacted, foundSecrets, secretCount };
  }

  sanitizeForModel(content: string): string {
    return this.redactSecrets(content).redacted;
  }
}
