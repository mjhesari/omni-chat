import { AppShell } from "@/components/layout/app-shell";
import { ChatProvider } from "@/features/chat/chat-provider";
import { GatewayProvider } from "@/features/gateway/gateway-provider";
import { PreferencesProvider } from "@/features/settings/preferences-provider";
import { connection } from "next/server";
import { chatMode } from "@/lib/server/omniroute";
import "@/features/workspace/management.css";
import "@/features/gateway/gateway.css";
import "@/features/catalog/catalog.css";
import "@/features/combos/combos.css";
import "@/features/observability/observability.css";
import "@/features/settings/settings.css";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <PreferencesProvider>
      <GatewayProvider>
        <ChatProvider mode={chatMode()}>
          <AppShell>{children}</AppShell>
        </ChatProvider>
      </GatewayProvider>
    </PreferencesProvider>
  );
}
