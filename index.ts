#!/usr/bin/env node
// gotul: Reads package.json and reports dependencies pinned to *, latest, an open-ended >= range or a moving git ref.
// Usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]
// Exit status: 0 nothing found, 1 findings, 2 a file could not be read.
// Needs Node.js 22.18 or newer (runs TypeScript directly). MIT License. See LICENSE.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export type Finding = { line: number; message: string };

const SECTIONS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

export function check(text: string, base = "."): Finding[] {
  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(text);
  } catch (e) {
    return [{ line: 1, message: `not valid JSON: ${(e as Error).message}` }];
  }
  const lines = text.split(/\r?\n/);
  const lineOf = (name: string) => lines.findIndex((l) => l.includes(`"${name}"`)) + 1 || 1;
  const out: Finding[] = [];
  for (const section of SECTIONS) {
    const deps = (pkg[section] ?? {}) as Record<string, string>;
    for (const [name, range] of Object.entries(deps)) {
      const at = lineOf(name);
      if (["", "*", "latest"].includes(range) || /^x(\.x)*$/i.test(range)) {
        out.push({ line: at, message: `${section}.${name} is "${range}", which accepts any version` });
      } else if (/^(git|github:|https?:)/.test(range) && !/#[0-9a-f]{7,40}$/.test(range)) {
        out.push({ line: at, message: `${section}.${name} points at a moving git ref` });
      } else if (range.startsWith(">=") && !range.includes("<")) {
        out.push({ line: at, message: `${section}.${name} has no upper bound (${range})` });
      }
    }
  }
  return out;
}

export function main(argv: string[]): number {
  const files: string[] = [];
  let json = false;
  let quiet = false;
  let max = 0;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--max") max = Number(argv[++i] ?? "0");
    else files.push(a);
  }
  if (files.length === 0 || Number.isNaN(max)) {
    console.error("usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]");
    return 2;
  }
  let total = 0;
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f === "-" ? 0 : f, "utf8");
    } catch (e) {
      console.error(`gotul: ${f}: ${(e as Error).message}`);
      return 2;
    }
    const found = check(text, f === "-" ? "." : dirname(f));
    found.sort((x, y) => x.line - y.line || (x.message < y.message ? -1 : x.message > y.message ? 1 : 0));
    for (const x of found) {
      total++;
      if (!quiet) console.log(json ? JSON.stringify({ file: f, line: x.line, message: x.message }) : `${f}:${x.line}: ${x.message}`);
      if (max && total >= max) return 1;
    }
  }
  return total ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
