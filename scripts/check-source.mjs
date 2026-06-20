import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["app", "components", "lib"];
const blocked = [/console\.log\(/, /\bdebugger\b/, /\bTODO\b/i];
const extensions = new Set([".ts", ".tsx"]);
const failures = [];

function extensionOf(file) {
  const dot = file.lastIndexOf(".");
  return dot === -1 ? "" : file.slice(dot);
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);

    if (stat.isDirectory()) {
      walk(path);
      continue;
    }

    if (!extensions.has(extensionOf(path))) {
      continue;
    }

    const source = readFileSync(path, "utf8");
    for (const pattern of blocked) {
      if (pattern.test(source)) {
        failures.push(`${path}: blocked pattern ${pattern}`);
      }
    }
  }
}

for (const root of roots) {
  walk(root);
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Source sanity check passed.");
