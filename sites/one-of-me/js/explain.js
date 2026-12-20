// Sentences for what compare.js found.

import { RUSSIAN_RESPELLING, ruleById } from "./spelling-rules.js";

export const PART_NAMES = { surname: "surname", given: "given name", patronymic: "patronymic" };

export const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;

const shown = (latin) => latin || "nothing";

/** The rule behind one Latin group, preferring the system that explains the whole word. */
export function ruleBehind(column, systems = []) {
  const rule = column.rules.find(({ id, viaRussian }) => !viaRussian && systems.includes(id))
    ?? column.rules.find(({ id }) => systems.includes(id))
    ?? column.rules.find(({ viaRussian }) => !viaRussian)
    ?? column.rules[0];
  if (!rule) return null;
  return { ...ruleById(rule.id), viaRussian: rule.viaRussian, russian: rule.viaRussian ? RUSSIAN_RESPELLING[column.letter] : "" };
}

export function ruleText(column, systems) {
  const rule = ruleBehind(column, systems);
  if (!rule) return "no published rule";
  return rule.viaRussian ? `${rule.name}, from the Russian spelling ${rule.russian}` : rule.name;
}

/** Every differing letter of a pair, with the rule on each side. A change that repeats is listed once, with `times`. */
export function differencesIn(comparison, document, reference) {
  const found = new Map();
  for (const [part, { differences }] of Object.entries(comparison.parts)) {
    for (const { letter, a, b, explained } of differences) {
      const line = {
        letter,
        here: shown(a.latin),
        there: shown(b.latin),
        hereRule: ruleText(a, document.parts[part].systems),
        thereRule: ruleText(b, reference.parts[part].systems),
        explained,
      };
      const key = Object.values(line).join("|");
      found.set(key, { ...line, times: (found.get(key)?.times ?? 0) + 1 });
    }
  }
  return [...found.values()];
}

const partsWith = (comparison, relation) =>
  Object.entries(comparison.parts).filter(([, part]) => part.relation === relation).map(([name]) => PART_NAMES[name]).join(" and ");

const lettersWith = (comparison, explained) =>
  Object.values(comparison.parts).flatMap(({ differences }) => differences).filter((difference) => difference.explained === explained).length;

/** One sentence per finding, the most serious first. */
export function findings(comparison, referenceLabel) {
  const lines = [];
  const other = partsWith(comparison, "other");
  const missing = partsWith(comparison, "missing");
  const initial = partsWith(comparison, "initial");
  const mistakes = lettersWith(comparison, false);
  const ruled = lettersWith(comparison, true);
  if (other) lines.push(`The ${other} does not fit the name above.`);
  if (mistakes) lines.push(`No rule explains ${count(mistakes, "letter")}. It looks like a typing mistake.`);
  if (missing) lines.push(`One of the two papers has no ${missing}.`);
  if (initial) lines.push(`The ${initial} is only an initial on one of them.`);
  if (ruled) {
    const letters = mistakes ? count(ruled, "other letter") : `the ${count(ruled, "letter")} that ${ruled === 1 ? "differs" : "differ"}`;
    lines.push(`${lines.length ? "" : "Same name. "}Published rules explain ${letters}.`);
  }
  if (comparison.order === "different") lines.push("The words are in a different order.");
  return lines.length ? lines : [`Spelled the same as on the ${referenceLabel.toLowerCase()}.`];
}
