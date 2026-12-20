// Lines a Latin spelling up under the original name, letter by letter, and says which
// published system explains each letter. Plain code: no model decides anything here.

import { KNOWN_LETTERS, RULES, spellingsOf } from "./spelling-rules.js";

export const PARTS = ["surname", "given", "patronymic"];
const MAX_WORD = 40;
// Cost of a letter no table explains, by how many Latin letters it swallows.
const UNEXPLAINED_COST = [1.05, 1, 1.6, 2.3];
const RUSSIAN_DETOUR_COST = 0.01;
// Above this share of unexplained letters it is another name, not a spelling of this one.
const OTHER_NAME_SHARE = 0.4;

export const cleanOriginal = (text) => text.normalize("NFC").toLowerCase().trim().replace(/[ʼ'’`]/g, "ъ").replace(/[\s-]+/g, "");

export const cleanLatin = (text) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, "");

export function unknownLetters(text) {
  return [...new Set([...cleanOriginal(text)].filter((letter) => !KNOWN_LETTERS.has(letter)))];
}

/** One column per original letter: { letter, latin, rules } where rules is [] when no table explains it. */
export function alignWord(original, latin) {
  const letters = [...cleanOriginal(original)].slice(0, MAX_WORD);
  const target = cleanLatin(latin).slice(0, MAX_WORD * 2);
  const best = Array.from({ length: letters.length + 1 }, () => new Array(target.length + 1).fill(null));
  best[0][0] = { cost: 0 };

  letters.forEach((letter, i) => {
    const options = spellingsOf(letters, i);
    for (let j = 0; j <= target.length; j += 1) {
      const here = best[i][j];
      if (!here) continue;
      const reach = (end, cost, column) => {
        const old = best[i + 1][end];
        if (end <= target.length && (!old || here.cost + cost < old.cost)) {
          best[i + 1][end] = { cost: here.cost + cost, from: j, column };
        }
      };
      for (const { latin: piece, rules } of options) {
        if (!target.startsWith(piece, j)) continue;
        const detour = rules.every((rule) => rule.viaRussian) ? RUSSIAN_DETOUR_COST : 0;
        reach(j + piece.length, detour, { letter, latin: piece, rules });
      }
      UNEXPLAINED_COST.forEach((cost, length) => {
        reach(j + length, cost, { letter, latin: target.slice(j, j + length), rules: [] });
      });
    }
  });

  const end = best[letters.length][target.length];
  if (!end) return { cost: Infinity, columns: [] };
  const columns = [];
  for (let i = letters.length, j = target.length; i > 0; i -= 1) {
    const step = best[i][j];
    columns.unshift(step.column);
    j = step.from;
  }
  return { cost: end.cost, columns };
}

const unexplainedIn = (columns) => columns.filter((column) => column.rules.length === 0).length;

/** Systems that explain every letter of the word on their own. */
export function singleSystems(columns) {
  return RULES.filter((rule) => columns.every((column) => column.rules.some(({ id }) => id === rule.id))).map(({ id }) => id);
}

function readPart(original, token) {
  if (!token) return { state: "missing", columns: [], unexplained: 0, systems: [] };
  const latin = cleanLatin(token);
  const initials = spellingsOf([...cleanOriginal(original)]).map((option) => option.latin);
  if (latin.length <= 2 && latin.length < cleanOriginal(original).length && initials.some((initial) => initial.startsWith(latin))) {
    return { state: "initial", columns: [], unexplained: 0, systems: [], latin };
  }
  const { columns } = alignWord(original, token);
  const unexplained = columns.length ? unexplainedIn(columns) : Infinity;
  if (unexplained > columns.length * OTHER_NAME_SHARE) return { state: "other", columns, unexplained, systems: [], latin };
  return { state: unexplained ? "partly" : "explained", columns, unexplained, systems: singleSystems(columns), latin };
}

const STATE_COST = { explained: 0, initial: 0.5, partly: 1, missing: 3, other: 4 };
const partCost = (part) => STATE_COST[part.state] + (Number.isFinite(part.unexplained) ? part.unexplained * 0.2 : 2);

function arrangements(tokens, names) {
  if (!names.length) return [{}];
  const [name, ...rest] = names;
  const without = arrangements(tokens, rest).map((plan) => ({ ...plan, [name]: null }));
  const withToken = tokens.flatMap((token, index) =>
    arrangements(tokens.filter((_, other) => other !== index), rest).map((plan) => ({ ...plan, [name]: token })));
  return [...withToken, ...without];
}

const MAX_TOKENS = 5;

/** Finds which printed word is the surname, the given name and the patronymic, in any order. */
export function readDocument(original, printed) {
  const names = PARTS.filter((part) => original[part]?.trim());
  const tokens = printed.split(/[\s,/<]+/).map((text, index) => ({ text, index })).filter(({ text }) => cleanLatin(text)).slice(0, MAX_TOKENS);
  let winner = null;
  for (const plan of arrangements(tokens, names)) {
    const parts = Object.fromEntries(names.map((name) => [name, readPart(original[name], plan[name]?.text)]));
    const used = names.filter((name) => plan[name]).length;
    const cost = names.reduce((sum, name) => sum + partCost(parts[name]), 0) + (tokens.length - used) * 2;
    if (!winner || cost < winner.cost) {
      const order = names.filter((name) => plan[name]).sort((a, b) => plan[a].index - plan[b].index);
      const taken = new Set(names.map((name) => plan[name]?.index));
      winner = { cost, parts, order, extra: tokens.filter(({ index }) => !taken.has(index)).map(({ text }) => text) };
    }
  }
  return winner;
}

const differingColumns = (a, b) =>
  a.columns.flatMap((column, index) => {
    const other = b.columns[index];
    return other && column.latin !== other.latin
      ? [{ letter: column.letter, index, a: column, b: other, explained: column.rules.length > 0 && other.rules.length > 0 }]
      : [];
  });

function relatePart(a, b) {
  if (a.state === "missing" && b.state === "missing") return { relation: "absent", letters: 0, differences: [] };
  if (a.state === "missing" || b.state === "missing") return { relation: "missing", letters: 0, differences: [] };
  if (a.state === "other" || b.state === "other") return { relation: "other", letters: 0, differences: [] };
  if (a.state === "initial" || b.state === "initial") return { relation: a.latin === b.latin ? "same" : "initial", letters: 0, differences: [] };
  const differences = differingColumns(a, b);
  if (!differences.length) return { relation: "same", letters: 0, differences };
  const relation = differences.every((difference) => difference.explained) ? "rule" : "unexplained";
  return { relation, letters: differences.length, differences };
}

const commonOrder = (a, b) => {
  const shared = a.order.filter((part) => b.order.includes(part));
  return shared.join() === b.order.filter((part) => shared.includes(part)).join() ? "same" : "different";
};

/** Compares two readings of the same original name. */
export function compareDocuments(original, a, b) {
  const names = PARTS.filter((part) => original[part]?.trim());
  const parts = Object.fromEntries(names.map((name) => [name, relatePart(a.parts[name], b.parts[name])]));
  return { parts, order: commonOrder(a, b) };
}

const SEVERITY = ["same", "absent", "rule", "initial", "missing", "unexplained", "other"];

/** The worst relation across the parts decides the verdict for the pair. */
export function verdictOf(comparison) {
  const relations = Object.values(comparison.parts).map(({ relation }) => relation);
  const worst = relations.reduce((a, b) => (SEVERITY.indexOf(b) > SEVERITY.indexOf(a) ? b : a), "same");
  return worst === "absent" ? "same" : worst;
}
