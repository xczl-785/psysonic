import { lstatSync, readdirSync, rmdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !["--status", "--keep-packaging", "--all"].includes(args[0]))) {
  console.error("Usage: clean-cache [--status | --keep-packaging | --all]");
  process.exit(2);
}

// Only touch compiler intermediates. Tauri installers, executables and dist stay intact.
const groups = [
  { label: "Vite", paths: ["node_modules/.vite", "node_modules/.vite-temp"] },
  ...["debug", "release"].map((profile) => ({
    label: "Cargo " + profile,
    packaging: profile === "release",
    paths: [".fingerprint", "build", "deps", "examples", "incremental"].map(
      (dir) => `src-tauri/target/${profile}/${dir}`,
    ),
  })),
];

function visit(path, remove, device) {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink() || stat.dev !== device) {
    console.warn("Skipping link or mount:", path);
    return 0;
  }
  if (stat.isFile()) {
    if (remove) unlinkSync(path);
    return stat.size;
  }
  if (!stat.isDirectory()) return 0;
  let bytes = 0;
  for (const name of readdirSync(path)) {
    bytes += visit(join(path, name), remove, device);
  }
  if (remove && !readdirSync(path).length) rmdirSync(path);
  return bytes;
}

function scan(relative, remove) {
  const device = lstatSync(root).dev;
  let path = root;
  for (const part of relative.split("/")) {
    path = join(path, part);
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) return 0;
    if (!stat.isDirectory() || stat.isSymbolicLink() || stat.dev !== device) {
      console.warn("Skipping unexpected path:", path);
      return 0;
    }
  }
  return visit(path, remove, device);
}

function report(mode) {
  let total = 0;
  for (const { label, paths, packaging } of groups) {
    const remove = mode === "--all" || (mode === "--keep-packaging" && !packaging);
    const bytes = paths.reduce((sum, path) => sum + scan(path, remove), 0);
    console.log(label, remove ? "removed" : "present", (bytes / 2 ** 20).toFixed(2), "MiB");
    total += bytes;
  }
  return total;
}

async function main() {
  console.log("Psysonic build caches (installers and dist are preserved)");
  let mode = args[0];
  if (!report("--status") || mode === "--status") return;
  if (!mode) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const choice = await rl.question("1) Clean Vite and debug  2) Also clean release  3) Cancel\n> ");
      if (choice !== "1" && choice !== "2") return;
      mode = choice === "1" ? "--keep-packaging" : "--all";
    } finally {
      rl.close();
    }
  }
  report(mode);
}

await main();
