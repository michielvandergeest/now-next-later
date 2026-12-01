#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseBoard } from "./parse.ts";
import { renderBoard } from "./render.ts";

const usage = "Usage: now-next-later <input.md> <output.html>";
const args = process.argv.slice(2);

async function main(): Promise<void> {
  if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
    console.log(usage);
    return;
  }

  const [input, output] = args;
  if (args.length !== 2 || !input || !output) throw new Error(usage);
  if (resolve(input) === resolve(output)) {
    throw new Error("Input and output must be different files.");
  }

  const markdown = await readFile(input, "utf8");
  const html = renderBoard(parseBoard(markdown));
  await writeFile(output, html, "utf8");
  console.log(`Created ${output}`);
}

try {
  await main();
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
