import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(path.join(projectRoot, "manifest.json"), "utf8"));
const xpiPath = path.resolve(
  projectRoot,
  "..",
  `chatgpt-queue-sender-firefox-v${manifest.version}-amo.xpi`,
);
const linterPath = path.join(projectRoot, "node_modules", "addons-linter", "bin", "addons-linter");

const result = spawnSync(
  process.execPath,
  [linterPath, "--self-hosted", "--output=json", xpiPath],
  { cwd: projectRoot, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
if (result.stderr) process.stderr.write(result.stderr);

let report;
try {
  report = JSON.parse(result.stdout.trim());
} catch {
  if (result.stdout) process.stdout.write(result.stdout);
  console.error("Could not parse addons-linter JSON output for the built XPI.");
  process.exit(1);
}

console.log(JSON.stringify(report));
const errors = report?.summary?.errors ?? report?.errors?.length ?? 0;
if (result.status !== 0 || errors > 0) {
  console.error(`Built XPI validation failed: ${errors} error(s).`);
  process.exit(1);
}

console.log(
  `Built XPI validation passed: ${report?.summary?.warnings ?? 0} warning(s), 0 errors.`,
);
