import { readFileSync } from "node:fs";
import type { Board } from "./parse.ts";

const template = readFileSync(new URL("./templates/turquoise.html", import.meta.url), "utf8");

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatDueDate(due: string): string {
  return new Date(`${due}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function renderBoard(board: Board): string {
  const sections = board.sections.map((section, index) => `
      <section class="column" aria-labelledby="section-${index + 1}">
        <h2 id="section-${index + 1}">${escapeHtml(section.category)}</h2>
        <p class="section-description">${escapeHtml(section.description)}</p>
        <ul>
          ${section.items.map((item) => `
          <li>
            <div class="item-heading">
              <h3>${escapeHtml(item.title)}</h3>
              ${item.label ? `<span class="badge">${escapeHtml(item.label)}</span>` : ""}
            </div>
            ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}
            ${item.status || item.due ? `<div class="item-metadata">
              ${item.status ? `<span class="status">Status: ${escapeHtml(item.status)}</span>` : ""}
              ${item.due ? `<time datetime="${escapeHtml(item.due)}">Due ${formatDueDate(item.due)}</time>` : ""}
            </div>` : ""}
          </li>`).join("")}
        </ul>
      </section>`).join("");

  const values = {
    title: escapeHtml(board.title),
    subtitle: board.subtitle ? `<p>${escapeHtml(board.subtitle)}</p>` : "",
    sections,
  };
  return template.replace(/\{\{(title|subtitle|sections)\}\}/g,
    (_match, field: keyof typeof values) => values[field]);
}
