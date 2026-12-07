import type { GatewaySettings } from "@/lib/types/gateway";

export const gatewaySettingsKey = "omnidesk.gateway-settings.v1";
export const defaultGatewaySettings: GatewaySettings = {
  safeDisplayName: "OmniRoute",
  baseUrl: "",
};
export interface GatewaySettingsErrors {
  safeDisplayName?: string;
  baseUrl?: string;
}

export function validateGatewaySettings(
  input: GatewaySettings,
):
  | { ok: true; settings: GatewaySettings }
  | { ok: false; errors: GatewaySettingsErrors } {
  const errors: GatewaySettingsErrors = {};
  const safeDisplayName = input.safeDisplayName.trim();
  let baseUrl = input.baseUrl.trim();
  if (!safeDisplayName || safeDisplayName.length > 60)
    errors.safeDisplayName = "نام اتصال باید بین ۱ تا ۶۰ نویسه باشد.";
  try {
    const parsed = new URL(baseUrl);
    if (
      !baseUrl ||
      baseUrl.length > 2048 ||
      !["http:", "https:"].includes(parsed.protocol) ||
      !parsed.hostname
    )
      throw new Error("Invalid URL");
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      errors.baseUrl =
        "نشانی باید بدون نام کاربری، رمز، query یا fragment باشد. کلید را داخل URL نگذارید.";
    } else baseUrl = parsed.href.replace(/\/+$/, "");
  } catch {
    errors.baseUrl = "یک نشانی کامل با http:// یا https:// وارد کنید.";
  }
  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, settings: { safeDisplayName, baseUrl } };
}

export function readGatewaySettings(): GatewaySettings | null {
  const raw = localStorage.getItem(gatewaySettingsKey);
  if (raw === null) return null;
  if (raw.length > 10000) throw new Error("Invalid gateway settings");
  const value: unknown = JSON.parse(raw);
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("baseUrl" in value) ||
    typeof value.baseUrl !== "string" ||
    !("safeDisplayName" in value) ||
    typeof value.safeDisplayName !== "string"
  )
    throw new Error("Invalid gateway settings");
  const result = validateGatewaySettings({
    baseUrl: value.baseUrl,
    safeDisplayName: value.safeDisplayName,
  });
  if (!result.ok) throw new Error("Invalid gateway settings");
  return result.settings;
}

export function saveGatewaySettings(settings: GatewaySettings): void {
  // Whitelist only non-secret configuration, even if a caller adds extra fields.
  localStorage.setItem(
    gatewaySettingsKey,
    JSON.stringify({
      version: 1,
      baseUrl: settings.baseUrl,
      safeDisplayName: settings.safeDisplayName,
    }),
  );
}
