// The interlinear table: the original letters on top, each document's Latin groups underneath.

import { PARTS, cleanOriginal } from "./compare.js";
import { el } from "./dom.js";
import { differencesIn, findings } from "./explain.js";

const CASCADE_MS = 520;
const MIN_COLUMN = 2;
const WORD_GAP = 1.4;

const partsOf = (original) => PARTS.filter((part) => original[part].trim());

/** Widest Latin group in each column, so every row can share one grid. */
function columnWidths(original, readings) {
  return partsOf(original).flatMap((part, index) => {
    const widths = [...cleanOriginal(original[part])].map((_, i) =>
      Math.max(MIN_COLUMN, ...readings.map(({ reading }) => reading.parts[part].columns[i]?.latin.length ?? 0)));
    return index ? [WORD_GAP, ...widths] : widths;
  });
}

const headRow = (original) =>
  el("div", { class: "letters head", lang: "tg", "aria-hidden": "true" }, partsOf(original).flatMap((part, i) => [
    i ? el("span", { class: "gap" }) : null,
    ...[...cleanOriginal(original[part])].map((letter, index) => el("span", { class: "cell" }, index ? letter : letter.toUpperCase())),
  ]));

function wordCells(original, part, reading, comparison) {
  const letters = [...cleanOriginal(original[part])];
  const { state, columns, latin } = reading.parts[part];
  if (state === "missing" || state === "initial" || state === "other") {
    const text = state === "missing" ? `no ${part === "given" ? "given name" : part}` : latin;
    return [el("span", { class: `cell whole ${state}`, style: `grid-column: span ${letters.length}` }, text)];
  }
  const changed = new Map((comparison?.parts[part].differences ?? []).map((difference) => [difference.index, difference.explained]));
  return columns.map((column, i) => {
    const mark = changed.has(i) ? (changed.get(i) ? " differs" : " unexplained") : (column.rules.length ? "" : " unexplained");
    return el("span", { class: `cell${mark}` }, el("i", { lang: "tg" }, column.letter), el("b", {}, column.latin || "–"));
  });
}

function documentRow(state, { document, reading, comparison }, handlers) {
  const isReference = document.id === state.referenceId;
  const reference = state.readings.find(({ document: { id } }) => id === state.referenceId);
  const differences = comparison ? differencesIn(comparison, reading, reference.reading) : [];
  const lines = comparison ? findings(comparison, reference.document.label) : ["Every other paper is compared with this one."];
  return el("div", { class: `row${isReference ? " reference" : ""}`, "data-document": document.id },
    el("div", { class: "papers" },
      el("input", { class: "label", "aria-label": "Document", value: document.label, maxlength: 40, "data-field": "label", oninput: (event) => handlers.edit(document.id, { label: event.target.value }) }),
      el("input", { class: "printed", "aria-label": `Name as printed on ${document.label || "this document"}`, placeholder: "Name as printed", value: document.printed, maxlength: 90, spellcheck: "false", autocapitalize: "characters", "data-field": "printed", oninput: (event) => handlers.edit(document.id, { printed: event.target.value }) }),
      el("div", { class: "row-tools" },
        el("label", {}, el("input", { type: "radio", name: "reference", value: document.id, checked: isReference, onchange: () => handlers.choose(document.id) }), "Compare with this"),
        state.documents.length > 2 ? el("button", { type: "button", class: "plain", "aria-label": `Remove ${document.label}`, onclick: () => handlers.remove(document.id) }, "Remove") : null)),
    el("div", { class: "reading-cell" },
      reading
        ? el("div", { class: "letters", role: "img", "aria-label": `${document.label}: ${document.printed}. ${lines.join(" ")}` }, partsOf(state.original).flatMap((part, i) => [
          i ? el("span", { class: "gap" }) : null,
          ...wordCells(state.original, part, reading, comparison),
        ]))
        : el("p", { class: "note" }, "Type the name exactly as this paper prints it."),
      reading ? el("p", { class: "finding" }, lines.join(" ")) : null,
      differences.length ? el("details", {},
        el("summary", {}, "Which rule made which letter"),
        el("ul", {}, differences.map((difference) => el("li", {},
          el("span", { lang: "tg", class: "letter" }, difference.letter),
          ` ${difference.here} here: ${difference.hereRule}. ${difference.there} on the ${reference.document.label.toLowerCase()}: ${difference.thereRule}.`)))) : null));
}

export function renderLoom(root, state, handlers) {
  const focused = document.activeElement;
  const keep = root.contains(focused) && focused.dataset.field
    ? { row: focused.closest(".row").dataset.document, field: focused.dataset.field, at: focused.selectionStart } : null;
  const opened = new Set([...root.querySelectorAll(".row:has(details[open])")].map((row) => row.dataset.document));
  const widths = columnWidths(state.original, state.readings.filter(({ reading }) => reading));
  root.style.setProperty("--units", widths.reduce((sum, width) => sum + width, 0) || 1);
  root.replaceChildren(
    el("div", { class: "row original-row" }, el("div", { class: "papers" }), el("div", { class: "reading-cell" }, headRow(state.original))),
    ...state.readings.map((entry) => documentRow(state, entry, handlers)),
  );
  // Set on each line, because --letter depends on the width of the line's own container.
  const template = widths.map((width) => `calc(${width} * var(--letter))`).join(" ");
  for (const line of root.querySelectorAll(".letters")) line.style.gridTemplateColumns = template;
  for (const id of opened) root.querySelector(`[data-document="${id}"] details`)?.setAttribute("open", "");
  if (keep) {
    const field = root.querySelector(`[data-document="${keep.row}"] [data-field="${keep.field}"]`);
    field?.focus();
    field?.setSelectionRange(keep.at, keep.at);
  }
}

/** The one animation on the page: printed letters slide out into the columns of the original. */
export function threadLoom(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const line of root.querySelectorAll(".row:not(.original-row) .letters")) {
    if (getComputedStyle(line).display !== "grid") continue;
    const start = line.getBoundingClientRect().left;
    let printed = 0;
    for (const cell of line.children) {
      const box = cell.getBoundingClientRect();
      const text = cell.querySelector("b");
      const offset = printed - (box.left - start);
      printed += text ? text.getBoundingClientRect().width : 16;
      cell.animate([{ transform: `translateX(${offset}px)` }, { transform: "none" }], { duration: CASCADE_MS, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards", delay: 120 });
    }
  }
}
