// Hook PostToolUse: formatea con Prettier y lintea con ESLint el archivo
// que Claude acaba de crear o editar. Sale con código 2 si ESLint deja
// errores sin arreglar, para que Claude reciba el feedback y lo corrija.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const LINTABLE = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let filePath;
try {
  filePath = JSON.parse(raw)?.tool_input?.file_path;
} catch {
  process.exit(0);
}
if (!filePath || !existsSync(filePath)) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const rel = path.relative(cwd, filePath);
if (
  rel.startsWith("..") ||
  path.isAbsolute(rel) ||
  /(^|[\\/])(node_modules|\.next)([\\/]|$)/.test(rel)
) {
  process.exit(0);
}

const run = (args) =>
  spawnSync("npx", ["--no-install", ...args], {
    cwd,
    shell: true,
    encoding: "utf8",
  });

const quoted = `"${filePath}"`;

const prettier = run(["prettier", "--write", "--ignore-unknown", quoted]);
if (prettier.status !== 0) {
  process.stderr.write(
    `Prettier falló en ${rel}:\n${prettier.stderr || prettier.stdout}`,
  );
}

if (LINTABLE.has(path.extname(filePath).toLowerCase())) {
  const eslint = run(["eslint", "--fix", quoted]);
  if (eslint.status !== 0) {
    process.stderr.write(
      `ESLint encontró problemas en ${rel}:\n${eslint.stdout}${eslint.stderr}`,
    );
    process.exit(2);
  }
}

process.exit(0);
