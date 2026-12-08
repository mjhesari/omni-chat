import { AppShell } from "@/components/layout/app-shell";
import { ChatProvider } from "@/features/chat/chat-provider";
import { GatewayProvider } from "@/features/gateway/gateway-provider";
import { PreferencesProvider } from "@/features/settings/preferences-provider";
import { connection } from "next/server";
import { chatMode, managementMode } from "@/lib/server/omniroute";
import { readConnection } from "@/lib/server/connection-settings";
import "@/features/workspace/management.css";
import "@/features/management/management.css";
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
        <ChatProvider
          key={readConnection().revision}
          mode={chatMode()}
          managementMode={managementMode()}
        >
          <AppShell>{children}</AppShell>
        </ChatProvider>
      </GatewayProvider>
    </PreferencesProvider>
  );
}
