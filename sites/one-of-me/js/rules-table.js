import { el } from "./dom.js";
import { KNOWN_LETTERS, RULES, RUSSIAN_RESPELLING } from "./spelling-rules.js";

const ALPHABET = "абвгғдеёжзийӣкқлмнопрстуӯфхҳцчҷшщъыьэюя";

const letterRow = (letter) => RULES.map((rule) => rule.letters[letter]);

/** Only the letters the tables disagree on, plus those some table lacks. */
export function renderRules(table) {
  const rows = [...ALPHABET].filter((letter) => KNOWN_LETTERS.has(letter)).map((letter) => ({ letter, cells: letterRow(letter) }))
    .filter(({ cells }) => new Set(cells).size > 1);
  table.replaceChildren(
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Letter"), RULES.map((rule) =>
      el("th", { scope: "col" }, el("a", { href: rule.source, rel: "noopener", title: rule.sourceLabel }, rule.name), el("small", {}, rule.note))))),
    el("tbody", {}, rows.map(({ letter, cells }) => el("tr", {},
      el("th", { scope: "row", lang: "tg" }, letter, RUSSIAN_RESPELLING[letter] ? el("small", {}, `Russian: ${RUSSIAN_RESPELLING[letter]}`) : null),
      cells.map((latin) => el("td", latin === undefined ? { class: "empty" } : {}, latin === undefined ? "no row" : latin || "dropped"))))),
  );
}
