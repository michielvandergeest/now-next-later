import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseBoard } from "../src/parse.ts";

test("parses the example, preserving item order, descriptions, and optional fields", async () => {
  const markdown = await readFile(new URL("../example.md", import.meta.url), "utf8");
  const board = parseBoard(markdown);
  assert.equal(board.title, "Moonberry Library board");
  assert.equal(board.subtitle, "Fictional book-sharing app - December 2026");
  assert.deepEqual(board.sections.map((section) => section.items.length), [5, 4, 2, 1]);
  assert.deepEqual(board.sections[0]?.items[0], {
    title: "Search the book catalog",
    description: "Find imaginary books by title, author, or genre.",
    label: "Discovery",
    due: "2026-12-04",
    status: "In progress",
  });
  assert.equal(board.sections[0]?.items[4]?.title, "Launch the sample collection");
  assert.deepEqual(board.sections[1]?.items[0], {
    title: "Share reading lists",
    description: "Let readers recommend collections to friends.",
  });
});

test("handles CRLF, mixed-case categories, empty categories, and multiline descriptions", () => {
  const board = parseBoard([
    "# Board", "", "A team", "update", "## LATER", "## nOw",
    "This week", "### First item", "Line one", "", "Line two", "## Next",
  ].join("\r\n"));
  assert.equal(board.subtitle, "A team update");
  assert.deepEqual(board.sections, [
    { category: "LATER", description: "", items: [] },
    { category: "nOw", description: "This week", items: [
      { title: "First item", description: "Line one Line two" },
    ] },
    { category: "Next", description: "", items: [] },
  ]);
});

test("accepts custom category names and preserves their spelling and Markdown order", () => {
  const board = parseBoard([
    "# Board", "## Exploring", "Future ideas", "### Book exchange",
    "Swap a story with a neighbor.", "## In progress", "## API & UI",
  ].join("\n"));
  assert.deepEqual(board.sections, [
    { category: "Exploring", description: "Future ideas", items: [
      { title: "Book exchange", description: "Swap a story with a neighbor." },
    ] },
    { category: "In progress", description: "", items: [] },
    { category: "API & UI", description: "", items: [] },
  ]);
});

test("accepts one, two, or many categories without losing items or changing their order", () => {
  for (const count of [1, 2, 4, 8]) {
    const categories = Array.from({ length: count }, (_, index) => `Stage ${index + 1}`);
    const board = parseBoard([
      "# Board",
      ...categories.map((category) => `## ${category}\n### Work for ${category}\nA description.`),
    ].join("\n"));
    assert.deepEqual(board.sections, categories.map((category) => ({
      category,
      description: "",
      items: [{ title: `Work for ${category}`, description: "A description." }],
    })));
  }
});

test("reports invalid input with line numbers", () => {
  const cases: [string, RegExp][] = [
    ["", /Line 1: Start/],
    ["Intro", /Line 1: Start/],
    ["## Now", /Line 1: Add # Title/],
    ["# Board\n# Another", /Line 2: Only one board title/],
    ["# Board\n### Item", /Line 2: Add a ## Category/],
    ["# Board", /Line 1: Add at least one ## Category heading/],
    ["# Board\n## Now\n## now", /Line 3: Duplicate category/],
    ["# Board\n## In progress\n## IN PROGRESS", /Line 3: Duplicate category/],
    ["# Board\n## Now\n### ", /Line 3: Use # Title/],
    ["# Board\n## Now\n#### Item", /Line 3: Use # Title/],
    ["# Board\n## Now\n> 50%", /Line 3: Fields must belong/],
    ["# Board\n## Now\n### Item\n>", /Line 4: The "label" field cannot be empty/],
    ["# Board\n## Now\n### Item\n> 50%\n> 60%", /Line 5: Only one "label" field/],
    ["# Board\n## Now\n- Item", /Line 3: Lists, tables/],
  ];
  for (const [markdown, message] of cases) {
    assert.throws(() => parseBoard(markdown), message);
  }
});

test("accepts fields in any order, with case-insensitive names and colons in values", () => {
  const board = parseBoard([
    "# Board", "## Now", "### Item", "> STATUS: In progress",
    "> due: 2028-02-29", "> Label: Team: Platform", "A description.",
    "### Another item", "> THIS WEEK", "## Next", "## Later",
  ].join("\n"));
  assert.deepEqual(board.sections[0]?.items, [
    { title: "Item", description: "A description.", status: "In progress",
      due: "2028-02-29", label: "Team: Platform" },
    { title: "Another item", description: "", label: "THIS WEEK" },
  ]);
});

test("each named field can be used on its own", () => {
  for (const [field, value] of [
    ["label", "Developer experience"], ["due", "2026-12-15"], ["status", "Planned"],
  ]) {
    const board = parseBoard(
      `# Board\n## Now\n### Item\n> ${field}: ${value}\n## Next\n## Later`,
    );
    assert.deepEqual(board.sections[0]?.items[0], {
      title: "Item", description: "", [field!]: value,
    });
  }
});

test("rejects unknown, empty, misplaced, and duplicate fields with line numbers", () => {
  const cases: [string, RegExp][] = [
    ["> owner: Platform", /Line 4: Unknown field "owner"/],
    ["> label:", /Line 4: The "label" field cannot be empty/],
    ["> due:", /Line 4: The "due" field cannot be empty/],
    ["> status: ", /Line 4: The "status" field cannot be empty/],
    ["> label: Team\n> LABEL: Other", /Line 5: Only one "label" field/],
    ["> Team\n> label: Other", /Line 5: Only one "label" field/],
    ["> label: Team\n> Other", /Line 5: Only one "label" field/],
    ["> due: 2026-12-01\n> due: 2026-12-02", /Line 5: Only one "due" field/],
    ["> status: Planned\n> status: Done", /Line 5: Only one "status" field/],
  ];
  for (const [fields, message] of cases) {
    assert.throws(() => parseBoard(
      `# Board\n## Now\n### Item\n${fields}\n## Next\n## Later`,
    ), message);
  }
  assert.throws(() => parseBoard(
    "# Board\n## Now\n> status: Planned\n## Next\n## Later",
  ), /Line 3: Fields must belong/);
});

test("rejects malformed or impossible due dates rather than normalizing them", () => {
  for (const due of [
    "tomorrow", "2026-2-01", "15-12-2026", "2026-12-15T12:00:00Z",
    "2026-02-29", "1900-02-29", "2026-04-31", "2026-13-01", "2026-01-00",
  ]) {
    assert.throws(() => parseBoard(
      `# Board\n## Now\n### Item\n> due: ${due}\n## Next\n## Later`,
    ), /Line 4: Due date must be a real date in YYYY-MM-DD format/);
  }
});
