import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const example = fileURLToPath(new URL("../example.md", import.meta.url));

function run(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
}

test("CLI writes HTML and reports argument, parse, and filesystem errors", async () => {
  const directory = await mkdtemp(join(tmpdir(), "now-next-later-"));
  try {
    const output = join(directory, "board.html");
    const result = run(example, output);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Created/);
    const html = await readFile(output, "utf8");
    assert.match(html, /<h1>Moonberry Library board<\/h1>/);
    assert.match(html, /<span class="badge">Discovery<\/span>/);
    assert.match(html, /<span class="status">Status: In progress<\/span>/);
    assert.match(html, /<time datetime="2026-12-04">Due 4 Dec 2026<\/time>/);

    const help = run("--help");
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Usage: now-next-later <input.md> <output.html>/);
    const missingArgs = run();
    assert.equal(missingArgs.status, 1);
    assert.match(missingArgs.stderr, /Usage:/);

    const invalid = join(directory, "invalid.md");
    await writeFile(invalid, "# Incomplete");
    const badInput = run(invalid, output);
    assert.equal(badInput.status, 1);
    assert.match(badInput.stderr, /Line 1: Add at least one ## Category heading/);
    assert.match(await readFile(output, "utf8"), /<h1>Moonberry Library board<\/h1>/);

    await writeFile(invalid, "# Board\n## Now\n### Item\n> due: 2026-02-30\n## Next\n## Later");
    const badDate = run(invalid, output);
    assert.equal(badDate.status, 1);
    assert.match(badDate.stderr, /Line 4: Due date must be a real date/);
    assert.equal(await readFile(output, "utf8"), html);

    await writeFile(invalid, "# Incomplete");
    const sameFile = run(invalid, invalid);
    assert.equal(sameFile.status, 1);
    assert.match(sameFile.stderr, /Input and output must be different/);
    assert.equal(await readFile(invalid, "utf8"), "# Incomplete");

    const missingInput = run(join(directory, "missing.md"), output);
    assert.equal(missingInput.status, 1);
    assert.match(missingInput.stderr, /ENOENT/);
    const badOutput = run(example, join(directory, "missing", "board.html"));
    assert.equal(badOutput.status, 1);
    assert.match(badOutput.stderr, /ENOENT/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
