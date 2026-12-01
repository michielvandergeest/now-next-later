# Now / Next / Later

A small TypeScript CLI that turns a Markdown board into a self-contained HTML
page. No runtime dependencies, frontend framework, server, or external assets.

## Installation and usage

Requires Node.js 24 or newer and Git. Replace `OWNER` in the commands below with
the GitHub repository owner. npm fetches the source and builds the package
automatically; no manual clone or TypeScript installation is needed.

### Install from GitHub

```sh
npm install --save-dev github:OWNER/now-next-later
npx --no-install now-next-later board.md board.html
```

For reproducible installs, append a commit hash or an existing release tag, such
as `github:OWNER/now-next-later#v0.1.0`. Private repositories require GitHub access.

Use the Markdown format below to create `board.md`. Alternatively, start with
the example included at `node_modules/now-next-later/example.md`.

For regular use, add a script to your project's `package.json`:

```json
{
  "scripts": {
    "board": "now-next-later board.md board.html"
  }
}
```

Then run `npm run board`.

### Run without adding a dependency

```sh
npx --package=github:OWNER/now-next-later now-next-later board.md board.html
```

Or install the command globally:

```sh
npm install --global github:OWNER/now-next-later
now-next-later board.md board.html
```

Open `board.html` in a browser. It works offline and keeps columns in a single
row, scrolling horizontally when needed, including on smaller screens. Focus the
board and use the arrow keys to scroll with a keyboard. Printing stacks all
columns vertically so none are clipped. To update the page, edit the Markdown
and run the command again. Run `now-next-later --help` for usage.

The design has a wider, emphasized first column, dark background, and cyan accents. The output
is a static page, not an editor.

### JavaScript API

The package also exports the parser and renderer as ES modules:

```js
import { readFile, writeFile } from "node:fs/promises";
import { parseBoard, renderBoard } from "now-next-later";

const markdown = await readFile("board.md", "utf8");
const board = parseBoard(markdown);
await writeFile("board.html", renderBoard(board), "utf8");
```

TypeScript declarations are included, with exported `Item`, `Section`, and
`Board` types. Parsing invalid Markdown throws an error with a line number.

## Markdown format

```markdown
# Moonberry Library board
Fictional book-sharing app - December 2026

## Now
Features for our first release

### Search the book catalog
Find imaginary books by title, author, or genre.

> label: Discovery
> due: 2026-12-15
> status: In progress

## Next
Ideas for the next release

### Share reading lists
Let readers recommend collections to friends.

## Later
Longer-term adventures

### Neighborhood book exchange
Help nearby readers swap books at fictional Moonberry meetups.

## Ideas
Possibilities to explore

### Host a story swap
Invite readers to trade imaginary tales.
```

- Start with one `# Title`. Text before the first category becomes the subtitle.
- Include one or more `## Category` headings, with no upper limit. Now / Next / Later is a convention,
  not a requirement: names such as In progress / Coming soon / Exploring also work.
- Category names and their Markdown order are preserved. Names must be unique
  (ignoring case). The first column is wider and emphasized, regardless of its name.
- Text between a category heading and its first item describes the category.
- Each `### Item title` starts an item. Following text becomes its description.
- Optional `> label: Text`, `> due: YYYY-MM-DD`, and `> status: Text` fields belong
  to the preceding item. Use one field per line, in any order, at most once each.
- Labels appear as pills. Status is free text displayed separately; no fixed set
  of statuses is required. Due dates appear as, for example, "Due 15 Dec 2026".
- Due dates must be real calendar dates in `YYYY-MM-DD` format. They are treated as
  dates without a time zone, so the displayed day does not change by location.
- `> THIS WEEK` still works as shorthand for `> label: THIS WEEK`.
- Field names are case-insensitive. Unknown fields, empty values, duplicate fields
  (including a shorthand label plus a named label), and invalid dates are rejected
  with line numbers. Values can contain colons, e.g. `> label: Team: Platform`.
- Subtitles, descriptions, and all three fields are optional. Categories may be empty.
- Blank lines are ignored; description lines are joined with spaces.
- Titles, descriptions, labels, and statuses are plain text. Inline formatting, links, and
  HTML are displayed literally, not interpreted.
- Use headings for items, not bullet lists. Lists, pipe tables, fenced code
  blocks, separators, and other heading levels are rejected with line numbers.

Output directories must already exist. Existing output files are overwritten.
Invalid input is reported before writing output; failures exit with code 1.
Keep the output separate from your source Markdown.

See [example.md](./example.md) for a fuller board.

## Development

```sh
git clone https://github.com/OWNER/now-next-later.git
cd now-next-later
npm ci
npm test
npm run generate -- example.md board.html
```

Node runs the TypeScript source directly during development. `npm ci` runs the
`prepare` script to build the package. Run `npm run build` to rebuild it or
`node dist/cli.js example.md board.html` to use the compiled CLI. The build
type-checks the source, produces JavaScript and type declarations in `dist/`, and
copies the HTML templates into `dist/templates/` for the installed package.
Git installs and `npm pack` also run `prepare`; install scripts must be enabled
when installing from GitHub. If npm requests build-script approval, review and
approve this package's `prepare` script.

The tests pack the package, install it in a temporary project without install
scripts or network access, and verify its CLI, API, and TypeScript types. A clean
local Git installation also verifies that `prepare` builds the package from source.
Compiled output, generated pages, package archives, and local dependencies are
ignored by Git. Keep the HTML template in `src/templates/`; it is source, not a
generated page.

- [src/parse.ts](./src/parse.ts): input types, parsing, and validation.
- [src/render.ts](./src/render.ts): rendering logic, escaping, and date formatting.
- [src/templates/turquoise.html](./src/templates/turquoise.html): default turquoise theme's HTML and CSS,
  with `{{title}}`, `{{subtitle}}`, and `{{sections}}` placeholders.
- [src/cli.ts](./src/cli.ts): file input/output and error reporting.
- [src/index.ts](./src/index.ts): public package exports.
- [test/](./test/): parser, escaping, and end-to-end CLI tests using Node's test runner.
