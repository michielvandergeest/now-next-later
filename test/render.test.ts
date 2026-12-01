import assert from "node:assert/strict";
import test from "node:test";
import { parseBoard } from "../src/parse.ts";
import { renderBoard } from "../src/render.ts";

test("renders all input text safely, with no executable markup", () => {
  const unsafe = `<script>alert("x" & 'y')</script>`;
  const escaped = "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;";
  const html = renderBoard(parseBoard([
    `# ${unsafe}`, unsafe, `## ${unsafe}`, unsafe, `### ${unsafe}`, unsafe,
    `> label: ${unsafe}`, `> status: ${unsafe}`, "## Next", "## Later",
  ].join("\n")));
  assert.ok(!html.includes("<script>"));
  assert.equal(html.split(escaped).length - 1, 9);
  assert.equal((html.match(/<section /g) ?? []).length, 3);
  assert.ok(html.includes('class="badge"'));
});

test("keeps template-like text and replacement characters literal in input", () => {
  const text = "{{title}} {{subtitle}} {{sections}} $& $$ $` $'";
  const escaped = "{{title}} {{subtitle}} {{sections}} $&amp; $$ $` $&#39;";
  const html = renderBoard(parseBoard(
    `# ${text}\n${text}\n## Category\n### ${text}`,
  ));
  assert.ok(html.includes(`<title>${escaped}</title>`));
  assert.ok(html.includes(`<h1>${escaped}</h1>`));
  assert.ok(html.includes(`<p>${escaped}</p>`));
  assert.ok(html.includes(`<h3>${escaped}</h3>`));
});

test("renders custom headings in order, preserving case and using independent IDs", () => {
  const html = renderBoard(parseBoard(
    "# Board\n## Exploring\n## In progress\n## API & UI",
  ));
  const headings = [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)]
    .map((match) => [match[1], match[2]]);
  assert.deepEqual(headings, [
    ["section-1", "Exploring"],
    ["section-2", "In progress"],
    ["section-3", "API &amp; UI"],
  ]);
  for (const [id] of headings) {
    assert.ok(html.includes(`aria-labelledby="${id}"`));
  }
});

test("renders every category and item in a single-column or larger board", () => {
  for (const count of [1, 4, 8]) {
    const categories = Array.from({ length: count }, (_, index) => `Stage ${index + 1}`);
    const html = renderBoard(parseBoard([
      "# Board",
      ...categories.map((category) => `## ${category}\n### Work for ${category}`),
    ].join("\n")));
    assert.deepEqual(
      [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map((match) => [match[1], match[2]]),
      categories.map((category, index) => [`section-${index + 1}`, category]),
    );
    for (const category of categories) {
      assert.ok(html.includes(`<h3>Work for ${category}</h3>`));
    }
  }
});

test("omits optional fields and subtitles when absent", () => {
  const html = renderBoard(parseBoard(
    "# Board\n## Now\n### Just a title\n## Next\n## Later",
  ));
  assert.ok(html.includes("<h3>Just a title</h3>"));
  assert.ok(!html.includes('<span class="badge">'));
  assert.ok(!html.includes('<div class="item-metadata">'));
  assert.ok(!html.includes('<span class="status">'));
  assert.ok(!html.includes("<time "));
  assert.ok(!html.includes("<header>\n      <h1>Board</h1>\n      <p>"));
});

test("renders a label, status, and a readable due date with a machine-readable value", () => {
  const html = renderBoard(parseBoard(
    "# Board\n## Now\n### Item\n> label: Platform\n> status: In progress\n> due: 2026-12-15\n## Next\n## Later",
  ));
  assert.ok(html.includes('<span class="badge">Platform</span>'));
  assert.ok(html.includes('<span class="status">Status: In progress</span>'));
  assert.ok(html.includes('<time datetime="2026-12-15">Due 15 Dec 2026</time>'));
});

test("renders due-only and status-only items without requiring a label", () => {
  const html = renderBoard(parseBoard(
    "# Board\n## Now\n### Due only\n> due: 2028-02-29\n### Status only\n> status: Planned\n## Next\n## Later",
  ));
  assert.ok(html.includes('<time datetime="2028-02-29">Due 29 Feb 2028</time>'));
  assert.ok(html.includes('<span class="status">Status: Planned</span>'));
  assert.ok(!html.includes('<span class="badge">'));
});
