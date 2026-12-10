import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
const root = path.resolve("packages/ide-extension");
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const stage = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-vsix-"));
const output = path.join(
  root,
  "dist",
  `${manifest.name}-${manifest.version}.vsix`,
);
try {
  const extension = path.join(stage, "extension");
  fs.mkdirSync(path.join(extension, "dist"), { recursive: true });
  fs.mkdirSync(path.join(extension, "media"), { recursive: true });
  // Explicit file allowlist: never recursively include workspace or private state.
  for (const file of [
    "package.json",
    "README.md",
    "dist/extension.cjs",
    "media/panel.js",
    "media/panel.css",
  ])
    fs.copyFileSync(path.join(root, file), path.join(extension, file));
  fs.writeFileSync(
    path.join(stage, "[Content_Types].xml"),
    `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="json" ContentType="application/json"/><Default Extension="cjs" ContentType="application/javascript"/><Default Extension="js" ContentType="application/javascript"/><Default Extension="css" ContentType="text/css"/><Default Extension="md" ContentType="text/markdown"/><Default Extension="vsixmanifest" ContentType="text/xml"/></Types>`,
  );
  fs.writeFileSync(
    path.join(stage, "extension.vsixmanifest"),
    `<?xml version="1.0"?><PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011"><Metadata><Identity Language="en-US" Id="${manifest.name}" Version="${manifest.version}" Publisher="${manifest.publisher}"/><DisplayName>OmniDesk Local Agent</DisplayName><Description xml:space="preserve">Shared reviewed local Agent adapter</Description><Categories>Other</Categories><Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="^1.95.0"/><Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui"/></Properties></Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/><Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/></Assets></PackageManifest>`,
  );
  fs.rmSync(output, { force: true });
  const result = spawnSync("zip", ["-q", "-r", output, "."], {
    cwd: stage,
    shell: false,
    stdio: "inherit",
  });
  if (result.error || result.status !== 0)
    throw new Error("VSIX packaging requires the system zip utility.");
  console.log(path.relative(process.cwd(), output));
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
