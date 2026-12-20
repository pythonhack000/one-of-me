// Two reads with no page state behind them. This page and the bridge for other sites both register them.

import { compareDocuments, readDocument, unknownLetters, verdictOf } from "./compare.js";
import { cardOf, cardText } from "./difference-card.js";
import { differencesIn, findings } from "./explain.js";
import { RULES, RUSSIAN_RESPELLING, spellingsOf } from "./spelling-rules.js";

export const explainLetterAction = {
  name: "explain_letter",
  description: "Show how each published rule writes one Cyrillic letter in Latin letters, with the source of each rule. Use it for questions about a letter or about why a rule exists. Changes nothing.",
  effect: "read",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["letter"],
    properties: { letter: { type: "string", minLength: 1, maxLength: 1, description: "One Cyrillic letter, such as ҷ." } },
  },
  execute: ({ letter }) => {
    const lower = letter.toLowerCase();
    if (unknownLetters(lower).length) return { ok: false, reason: `There is no rule here for ${letter}. The tables cover Russian and Tajik letters.` };
    return {
      ok: true,
      letter: lower,
      russianSpelling: RUSSIAN_RESPELLING[lower] ?? null,
      spellings: spellingsOf([lower]).map(({ latin, rules }) => ({
        latin: latin || "dropped",
        rules: rules.map(({ id, viaRussian }) => (viaRussian ? `${id}, after the Russian spelling` : id)),
      })),
      rules: RULES.map(({ id, name, note, sourceLabel, source }) => ({ id, name, note, source: `${sourceLabel}: ${source}` })),
    };
  },
};

const word = (description) => ({ type: "string", minLength: 1, maxLength: 40, description });

export const explainSpellingsAction = {
  name: "explain_spellings",
  description: "Compare two Latin spellings of one Cyrillic word and say which published rule made each differing letter, or that no rule does. Runs in the visitor's browser and stores nothing. Changes nothing.",
  effect: "read",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["cyrillic", "first", "second"],
    properties: {
      cyrillic: word("The word in Cyrillic, one name at a time."),
      first: word("One Latin spelling of it."),
      second: word("The other Latin spelling."),
    },
  },
  execute: ({ cyrillic, first, second }) => {
    const odd = unknownLetters(cyrillic);
    if (odd.length) return { ok: false, reason: `There is no rule here for ${odd.join(" ")}. The tables cover Russian and Tajik letters.` };
    const original = { surname: cyrillic };
    const a = readDocument(original, first);
    const b = readDocument(original, second);
    const comparison = compareDocuments(original, a, b);
    return {
      ok: true,
      verdict: verdictOf(comparison),
      findings: findings(comparison, "second spelling"),
      letters: differencesIn(comparison, a, b),
      card: cardText(cardOf(comparison)),
    };
  },
};
