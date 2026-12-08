/** Historical Plan 9 review of the installed package and matching release.
 * See docs/live-chat.md for subsequent text-chat activation. Never a runtime probe.
 */
export const reviewedOmniRouteVersion = "3.8.53";
const upstream = "https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/";
export const omniRouteEvidence = {
  reviewedOn: "2026-12-08",
  version: reviewedOmniRouteVersion,
  packageSource: `${upstream}package.json`,
  openApiSource: `${upstream}docs/openapi.yaml`,
  deployment: "responding-inference-key-verified-management-denied",
  defaultHealthProbe: "ok",
  servedOpenApiVersion: "3.8.53",
  servedOpenApiSha256:
    "0caaa002733cc8d357ff3f5ecbaf9b92680848476a6e1bf7bbd5029a4e44bfcb",
  /** Observations, not an active URL configuration or a successful login. */
  probes: {
    liveness: { status: 200, result: "ok" },
    openApi: { status: 200, result: "version-matches-installed-package" },
    healthDetails: { status: 200, result: "public-redacted-view-only" },
    publicModels: { status: 401, result: "authentication-required" },
    managementModels: { status: 401, result: "authentication-required" },
    providers: { status: 401, result: "authentication-required" },
    combos: { status: 401, result: "authentication-required" },
    usage: { status: 401, result: "authentication-required" },
    logs: { status: 401, result: "authentication-required" },
  },
  /** Subsequent GET checks with the user-supplied credential, never recorded here. */
  authenticatedProbes: {
    publicModels: { status: 200, result: "model-list-verified", count: 16 },
    managementModels: { status: 403, result: "permission-denied" },
    providers: { status: 403, result: "permission-denied" },
    combos: { status: 403, result: "permission-denied" },
    usage: { status: 403, result: "permission-denied" },
    logs: { status: 403, result: "permission-denied" },
    healthDetails: { status: 200, result: "public-redacted-view-only" },
  },
} as const;

export const endpointEvidence = [
  {
    id: "liveness",
    method: "GET",
    path: "/api/health",
    access: "public",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/health/route.ts`,
  },
  {
    id: "healthDetails",
    method: "GET",
    path: "/api/monitoring/health",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/monitoring/health/route.ts`,
  },
  {
    id: "publicModels",
    method: "GET",
    path: "/api/v1/models",
    access: "inference-policy",
    evidence: "documented-and-packaged",
    source: `${upstream}docs/openapi.yaml`,
  },
  {
    id: "managementModels",
    method: "GET",
    path: "/api/models",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/models/route.ts`,
  },
  {
    id: "providers",
    method: "GET",
    path: "/api/providers",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/providers/route.ts`,
  },
  {
    id: "combos",
    method: "GET",
    path: "/api/combos",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/combos/route.ts`,
  },
  {
    id: "usage",
    method: "GET",
    path: "/api/usage/analytics",
    access: "management",
    evidence: "documented-and-packaged",
    source: `${upstream}docs/openapi.yaml`,
  },
  {
    id: "logs",
    method: "GET",
    path: "/api/usage/call-logs",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/usage/call-logs/route.ts`,
  },
  {
    id: "logDetail",
    method: "GET",
    path: "/api/usage/call-logs/{id}",
    access: "management",
    evidence: "documented-and-packaged",
    source: `${upstream}docs/openapi.yaml`,
  },
  {
    id: "recentLogs",
    method: "GET",
    path: "/api/usage/request-logs",
    access: "management",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/usage/request-logs/route.ts`,
  },
  {
    id: "comboTrace",
    method: "GET",
    path: "/api/usage/combo-trace/{id}",
    access: "management",
    evidence: "documented-and-packaged",
    source: `${upstream}docs/openapi.yaml`,
  },
  {
    id: "chat",
    method: "POST",
    path: "/api/v1/chat/completions",
    access: "inference-policy",
    evidence: "source-reviewed",
    source: `${upstream}src/app/api/v1/chat/completions/route.ts`,
  },
] as const;
export type EndpointId = (typeof endpointEvidence)[number]["id"];

export interface FeatureCapability {
  id:
    | "chat"
    | "models"
    | "providers"
    | "combos"
    | "analytics"
    | "logs"
    | "trace"
    | "comboEditing"
    | "providerEditing"
    | "attachments";
  current: "mock" | "local" | "unavailable";
  gateway: "unverified";
  endpointIds: readonly EndpointId[];
  fallback: string;
}
/** Source availability is not proof of permission, deployment support or a complete DTO mapping. */
export const featureCapabilities: readonly FeatureCapability[] = [
  {
    id: "chat",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["chat", "publicModels"],
    fallback:
      "Explicit canned Mock responses only; no automatic switch or real-to-mock fallback.",
  },
  {
    id: "models",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["publicModels", "managementModels"],
    fallback: "Unknown fields and unavailable targets stay explicit.",
  },
  {
    id: "providers",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["providers"],
    fallback:
      "Read-only fixtures; connection accounts must be grouped explicitly before becoming provider rows.",
  },
  {
    id: "combos",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["combos"],
    fallback:
      "Keep unknown strategy/members; never infer the invocation model from a UI ID.",
  },
  {
    id: "analytics",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["usage"],
    fallback:
      "Unavailable is distinct from zero; never aggregate a partial log page as complete usage.",
  },
  {
    id: "logs",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["logs", "logDetail", "recentLogs"],
    fallback:
      "No data, denied access, schema errors and unavailable history remain distinct; payload hidden by default.",
  },
  {
    id: "trace",
    current: "mock",
    gateway: "unverified",
    endpointIds: ["comboTrace"],
    fallback:
      "Only recorded/correlated steps; route preview and combo membership are not request traces.",
  },
  {
    id: "comboEditing",
    current: "local",
    gateway: "unverified",
    endpointIds: [],
    fallback: "Browser Prototype only. No management write adapter exists.",
  },
  {
    id: "providerEditing",
    current: "unavailable",
    gateway: "unverified",
    endpointIds: [],
    fallback: "Read-only UI; no provider mutation or credential collection.",
  },
  {
    id: "attachments",
    current: "local",
    gateway: "unverified",
    endpointIds: [],
    fallback:
      "Metadata-only mock chips; no content read, upload or inferred file support.",
  },
];
