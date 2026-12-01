export type Item = {
  title: string;
  description: string;
  label?: string;
  due?: string;
  status?: string;
};

export type Section = {
  category: string;
  description: string;
  items: Item[];
};

export type Board = {
  title: string;
  subtitle: string;
  sections: Section[];
};

export function parseBoard(markdown: string): Board {
  const board: Board = { title: "", subtitle: "", sections: [] };
  let section: Section | undefined;
  let item: Item | undefined;
  const lines = markdown.split(/\r?\n/);

  function fail(line: number, message: string): never {
    throw new Error(`Line ${line}: ${message}`);
  }

  for (const [index, rawLine] of lines.entries()) {
    const lineNumber = index + 1;
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#")) {
      const heading = /^(#{1,3})\s+(.+)$/.exec(line);
      if (!heading) {
        fail(lineNumber, "Use # Title, ## Category, or ### Item title.");
      }

      const level = heading[1]?.length;
      const text = heading[2]!.trim();

      if (level === 1) {
        if (board.title) fail(lineNumber, "Only one board title is allowed.");
        board.title = text;
      } else {
        if (!board.title) fail(lineNumber, "Add # Title before any categories or items.");

        if (level === 2) {
          if (board.sections.some((entry) => entry.category.toLowerCase() === text.toLowerCase())) {
            fail(lineNumber, `Duplicate category "${text}".`);
          }
          section = { category: text, description: "", items: [] };
          board.sections.push(section);
          item = undefined;
        } else {
          if (!section) fail(lineNumber, "Add a ## Category heading before items.");
          item = { title: text, description: "" };
          section.items.push(item);
        }
      }
      continue;
    }

    if (!board.title) fail(lineNumber, "Start the file with # Title.");

    if (line.startsWith(">")) {
      if (!item) fail(lineNumber, "Fields must belong to an item.");
      const fieldText = line.slice(1).trim();
      const colon = fieldText.indexOf(":");
      const field = colon === -1 ? "label" : fieldText.slice(0, colon).trim().toLowerCase();
      const value = colon === -1 ? fieldText : fieldText.slice(colon + 1).trim();

      if (field !== "label" && field !== "due" && field !== "status") {
        fail(lineNumber, `Unknown field "${field}". Use label, due, or status.`);
      }
      if (!value) fail(lineNumber, `The "${field}" field cannot be empty.`);
      if (item[field] !== undefined) {
        fail(lineNumber, `Only one "${field}" field is allowed per item.`);
      }
      if (field === "due") {
        const date = new Date(`${value}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())
          || date.toISOString().slice(0, 10) !== value) {
          fail(lineNumber, "Due date must be a real date in YYYY-MM-DD format.");
        }
      }
      item[field] = value;
      continue;
    }

    if (/^(?:[-+*](?:\s|$)|\d+[.)](?:\s|$)|`{3}|~{3}|\||-{3,}$|_{3,}$|\*{3,}$)/.test(line)) {
      fail(lineNumber, "Lists, tables, code blocks, and separators are not supported. Use plain text.");
    }

    if (item) {
      item.description = `${item.description} ${line}`.trim();
    } else if (section) {
      section.description = `${section.description} ${line}`.trim();
    } else {
      board.subtitle = `${board.subtitle} ${line}`.trim();
    }
  }

  if (!board.title) fail(1, "Start the file with # Title.");
  if (board.sections.length === 0) {
    fail(lines.length, "Add at least one ## Category heading.");
  }
  return board;
}
