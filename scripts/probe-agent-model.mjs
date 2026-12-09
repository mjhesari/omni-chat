// Explicit synthetic capability test only. No project files, state writes or raw output.
import { loadApp } from "./load-app-typescript.mjs";
import {
  listModels,
  probeToolSupport,
} from "../packages/omniroute-client/dist/index.js";
import { lookupIndependentModel } from "../packages/omniroute-client/dist/node/operator.js";
const args = process.argv.slice(2),
  model = args[args.indexOf("--model") + 1];
if (
  !args.includes("--consent") ||
  !args.includes("--model") ||
  !model ||
  model.startsWith("--")
)
  throw new Error(
    "Use --model EXACT_MODEL_ID --consent [--operator-selected] (two small inference requests)",
  );
try {
  const saved = loadApp("./lib/server/connection-settings.ts").readConnection();
  const profile = { baseUrl: saved.baseUrl, apiKey: saved.apiKey };
  const signal = AbortSignal.timeout(90000);
  let target = (await listModels(profile, signal)).find((x) => x.id === model);
  if (!target && args.includes("--operator-selected"))
    target = await lookupIndependentModel(saved, model, signal);
  if (!target || target.kind !== "model") {
    console.log(
      JSON.stringify({
        model,
        status: "blocked",
        reason: "independent_model_not_in_public_inventory",
        inferenceRequests: 0,
      }),
    );
    process.exitCode = 2;
  } else {
    await probeToolSupport(profile, model, signal);
    console.log(
      JSON.stringify({
        model,
        status: "verified",
        inferenceRequests: 2,
        projectFilesSent: 0,
      }),
    );
  }
} catch (error) {
  console.log(
    JSON.stringify({
      model,
      status: "failed",
      code: typeof error?.code === "string" ? error.code : "unavailable",
    }),
  );
  process.exitCode = 1;
}
