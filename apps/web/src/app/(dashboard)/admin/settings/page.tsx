"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiKeysTab } from "@/components/settings/api-keys-tab";
import { SmtpTab } from "@/components/settings/smtp-tab";
import { GitHubTokensTab } from "@/components/settings/github-tokens-tab";
import { ForgejoTab } from "@/components/settings/forgejo-tab";
import { SandboxTab } from "@/components/settings/sandbox-tab";
import { GithubAppTab } from "@/components/settings/github-app-tab";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Ajustes</h1>
        <p className="text-sm text-muted-foreground">Configuración del sistema (solo Root)</p>
      </div>
      <Tabs defaultValue="api-keys" className="w-full">
        <TabsList>
          <TabsTrigger value="api-keys">API Keys (IA)</TabsTrigger>
          <TabsTrigger value="github-tokens">Tokens GitHub</TabsTrigger>
          <TabsTrigger value="github-app">GitHub App</TabsTrigger>
          <TabsTrigger value="forgejo">Forgejo</TabsTrigger>
          <TabsTrigger value="sandbox">Sandbox</TabsTrigger>
          <TabsTrigger value="smtp">SMTP / Email</TabsTrigger>
        </TabsList>
        <TabsContent value="api-keys">
          <ApiKeysTab />
        </TabsContent>
        <TabsContent value="github-tokens">
          <GitHubTokensTab />
        </TabsContent>
        <TabsContent value="github-app">
          <GithubAppTab />
        </TabsContent>
        <TabsContent value="forgejo">
          <ForgejoTab />
        </TabsContent>
        <TabsContent value="sandbox">
          <SandboxTab />
        </TabsContent>
        <TabsContent value="smtp">
          <SmtpTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
