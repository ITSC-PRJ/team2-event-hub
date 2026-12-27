// Next resolves @/ at build time. Use the same source modules when running Node tests.
import { readFile } from "node:fs/promises";
import ts from "typescript";

export function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const url = new URL("../src/" + specifier.slice(2) + ".ts", import.meta.url);
    return { url: url.href, shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!url.endsWith(".ts")) return next(url, context);
  const { outputText } = ts.transpileModule(await readFile(new URL(url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return { format: "module", source: outputText, shortCircuit: true };
}
