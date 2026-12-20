// The printable page. Every line on it comes from the comparison or from an office's own reply.

import { el } from "./dom.js";
import { differencesIn, findings } from "./explain.js";
import { RULES } from "./spelling-rules.js";
import { PARTS } from "./compare.js";

const today = () => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

const fullName = (original) => PARTS.map((part) => original[part].trim()).filter(Boolean).join(" ");

function pairBlock(entry, reference) {
  const differences = differencesIn(entry.comparison, entry.reading, reference.reading);
  return el("section", {},
    el("h4", {}, `${entry.document.label}: ${entry.document.printed}`),
    el("p", {}, findings(entry.comparison, reference.document.label).join(" ")),
    differences.length ? el("table", {},
      el("thead", {}, el("tr", {}, ["Letter", entry.document.label, reference.document.label].map((text) => el("th", { scope: "col" }, text)))),
      el("tbody", {}, differences.map((difference) => el("tr", {},
        el("th", { scope: "row", lang: "tg" }, difference.letter, difference.times > 1 ? el("small", {}, ` ${difference.times} times`) : null),
        el("td", {}, el("b", {}, difference.here), ` ${difference.hereRule}`),
        el("td", {}, el("b", {}, difference.there), ` ${difference.thereRule}`))))) : null);
}

const answerBlock = (answer, label) =>
  el("section", {},
    el("h4", {}, `${answer.office}, about the ${label.toLowerCase()}`),
    el("p", {}, answer.headline),
    ...answer.reasons.map(({ text, quote, section }) => el("p", {}, text, quote ? el("q", {}, quote) : null, el("small", {}, ` ${section}`))),
    el("p", { class: "source" }, `${answer.source.title}, read ${answer.source.read}. ${answer.source.url}`));

function usedRules(state, reference) {
  const text = state.readings.filter(({ comparison }) => comparison)
    .flatMap(({ comparison, reading }) => differencesIn(comparison, reading, reference.reading))
    .flatMap(({ hereRule, thereRule }) => [hereRule, thereRule]).join("\n");
  return RULES.filter(({ name }) => text.includes(name));
}

export function renderStatement(root, state) {
  const reference = state.readings.find(({ document }) => document.id === state.referenceId);
  const pairs = state.readings.filter(({ comparison }) => comparison);
  if (!reference?.reading || !pairs.length) {
    root.replaceChildren(el("p", { class: "note" }, "The statement appears once two papers have a name on them."));
    return;
  }
  const rules = usedRules(state, reference);
  root.replaceChildren(
    el("h3", {}, "Statement about the spelling of a name"),
    el("p", {}, "The papers listed here belong to one person. In Cyrillic the name is ", el("strong", { lang: "tg" }, fullName(state.original)), ". The ", reference.document.label.toLowerCase(), " prints it as ", el("strong", {}, reference.document.printed), "."),
    ...pairs.map((entry) => pairBlock(entry, reference)),
    ...state.answers.map((answer) => answerBlock(answer, state.documents.find(({ id }) => id === answer.documentId).label)),
    rules.length ? el("section", {}, el("h4", {}, "Sources for the letters"), el("ul", { class: "source" }, rules.map((rule) => el("li", {}, `${rule.name}: ${rule.sourceLabel}. ${rule.source}`)))) : null,
    el("div", { class: "sign" }, el("span", {}, "Signature"), el("span", {}, `Date: ${today()}`)),
  );
}

