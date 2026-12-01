import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));

function npm(cwd: string, ...args: string[]): string {
  const npmCli = process.env.npm_execpath;
  assert.ok(npmCli, "Run this test with npm test.");
  return execFileSync(process.execPath, [npmCli, ...args], {
    cwd, encoding: "utf8", timeout: 60_000,
  });
}

test("the packed package installs offline and provides a CLI, API, and TypeScript types", async () => {
  const directory = await mkdtemp(join(tmpdir(), "board-package-"));
  try {
    npm(root, "pack", "--pack-destination", directory);
    const archives = (await readdir(directory)).filter((name) => name.endsWith(".tgz"));
    assert.equal(archives.length, 1);
    const archive = join(directory, archives[0]!);
    const consumer = join(directory, "consumer");
    await mkdir(consumer);
    await writeFile(join(consumer, "package.json"), JSON.stringify({
      private: true, type: "module",
    }));

    npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", archive);
    const installed = join(consumer, "node_modules", "now-next-later");
    assert.deepEqual((await readdir(installed)).sort(), [
      "README.md", "dist", "example.md", "package.json",
    ]);

    const help = npm(consumer, "exec", "--offline", "--", "now-next-later", "--help");
    assert.match(help, /Usage: now-next-later <input.md> <output.html>/);
    npm(consumer, "exec", "--offline", "--", "now-next-later",
      join(installed, "example.md"), "board.html");
    const html = await readFile(join(consumer, "board.html"), "utf8");
    assert.match(html, /<h1>Moonberry Library board<\/h1>/);
    assert.match(html, /<time datetime="2026-12-04">Due 4 Dec 2026<\/time>/);
    assert.ok(html.includes('class="board"'));
    assert.ok(!html.includes("{{sections}}"));

    const apiOutput = execFileSync(process.execPath, ["--input-type=module", "-e", `
      import { parseBoard, renderBoard } from "now-next-later";
      const board = parseBoard("# API board\\n## In progress\\n## Coming soon\\n## Exploring\\n## Ideas");
      console.log(renderBoard(board));
    `], { cwd: consumer, encoding: "utf8" });
    assert.match(apiOutput, /<h1>API board<\/h1>/);
    assert.match(apiOutput, /<h2 id="section-1">In progress<\/h2>/);
    assert.match(apiOutput, /<h2 id="section-4">Ideas<\/h2>/);

    const typeCheck = join(consumer, "usage.ts");
    await writeFile(typeCheck, `
      import { parseBoard, renderBoard } from "now-next-later";
      import type { Item, Section, Board } from "now-next-later";
      const item: Item = { title: "Work", description: "", due: "2026-12-15" };
      const section: Section = { category: "In progress", description: "", items: [item] };
      const board: Board = parseBoard("# Board\\n## Now\\n## Next\\n## Later");
      board.sections[0] = section;
      const html: string = renderBoard(board);
      section.category = "Exploring";
      // @ts-expect-error Category names must be strings.
      section.category = 123;
    `);
    execFileSync(process.execPath, [
      join(root, "node_modules", "typescript", "bin", "tsc"),
      "--noEmit", "--strict", "--module", "nodenext", "--target", "es2024",
      typeCheck,
    ], { cwd: consumer, encoding: "utf8" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("Git installation builds and runs the CLI without committed build output", async () => {
  const directory = await mkdtemp(join(tmpdir(), "board-git-"));
  try {
    const source = join(directory, "source");
    const consumer = join(directory, "consumer");
    const hooks = join(directory, "hooks");
    await mkdir(source);
    await mkdir(consumer);
    await mkdir(hooks);
    for (const name of ["package.json", "package-lock.json", "tsconfig.json", "src", "README.md", "example.md"]) {
      await cp(join(root, name), join(source, name), { recursive: true });
    }

    function git(...args: string[]): void {
      execFileSync("git", args, { cwd: source, encoding: "utf8", timeout: 30_000 });
    }
    git("init", "--initial-branch=main");
    git("config", "user.name", "Package test");
    git("config", "user.email", "package-test@example.invalid");
    git("config", "core.hooksPath", hooks);
    git("add", ".");
    git("commit", "--no-gpg-sign", "-m",
      "Create package test fixture\n\nCo-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>");

    await writeFile(join(consumer, "package.json"), JSON.stringify({ private: true }));
    npm(consumer, "install", "--offline", "--ignore-scripts=false", "--no-audit", "--no-fund",
      `git+${pathToFileURL(source).href}#main`);
    npm(consumer, "exec", "--offline", "--", "now-next-later",
      join(consumer, "node_modules", "now-next-later", "example.md"), "board.html");
    assert.match(await readFile(join(consumer, "board.html"), "utf8"),
      /<h1>Moonberry Library board<\/h1>/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
