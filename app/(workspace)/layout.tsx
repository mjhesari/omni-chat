import { AppShell } from "@/components/layout/app-shell";
import { ChatProvider } from "@/features/chat/chat-provider";
import { GatewayProvider } from "@/features/gateway/gateway-provider";
import { PreferencesProvider } from "@/features/settings/preferences-provider";
import "@/features/workspace/management.css";
import "@/features/gateway/gateway.css";
import "@/features/catalog/catalog.css";
import "@/features/combos/combos.css";
import "@/features/observability/observability.css";
import "@/features/settings/settings.css";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PreferencesProvider>
      <GatewayProvider>
        <ChatProvider>
          <AppShell>{children}</AppShell>
        </ChatProvider>
      </GatewayProvider>
    </PreferencesProvider>
  );
}
