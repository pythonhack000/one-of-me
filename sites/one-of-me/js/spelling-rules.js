// Published ways to write Cyrillic names in Latin letters, one table per system.
// Every table cites where it was read. A letter missing from a table is missing from the source.

const BASE = {
  а: "A", б: "B", в: "V", г: "G", д: "D", е: "E", ж: "ZH", з: "Z", и: "I", к: "K", л: "L", м: "M", н: "N",
  о: "O", п: "P", р: "R", с: "S", т: "T", у: "U", ф: "F", х: "KH", ч: "CH", ш: "SH", щ: "SHCH", ы: "Y", ь: "", э: "E",
};

const WIKIPEDIA = "https://en.wikipedia.org/wiki/Romanization_of_Russian";

const ORDER_310 = "https://legalacts.ru/doc/prikaz-mvd-rf-ot-26051997-n-310/";
const VOWELS = "аеёиоуыэюяӣӯў";

// `exceptions` hold the position rules: { letter, after, before, latin }. "" in `before` means the end of the word.
export const RULES = [
  {
    id: "icao",
    name: "ICAO Doc 9303",
    note: "Passports worldwide. Russia since 2013.",
    source: "https://www.icao.int/sites/default/files/publications/DocSeries/9303_p3_cons_en.pdf",
    sourceLabel: "Doc 9303 Part 3, 8th edition, section 6 B",
    letters: { ...BASE, ё: "E", й: "I", ц: "TS", ъ: "IE", ю: "IU", я: "IA", ғ: "G", ў: "U" },
  },
  {
    id: "ru2010",
    name: "GOST R 52535.1",
    note: "Russian passports, 2010 to 2013.",
    source: WIKIPEDIA,
    sourceLabel: "Romanization of Russian, passport (2010) column",
    letters: { ...BASE, ё: "E", й: "I", ц: "TC", ъ: "", ю: "IU", я: "IA" },
  },
  {
    id: "ru1997",
    name: "Order 310, English",
    note: "Russian passports, 1997 to 2010.",
    source: ORDER_310,
    sourceLabel: "Interior Ministry order 310 of 26 May 1997, English table",
    letters: { ...BASE, ё: "E", й: "Y", ц: "TS", ъ: "", ю: "YU", я: "YA" },
    exceptions: [{ letter: "е", after: "ь", latin: "YE" }, { letter: "ё", after: "ь", latin: "YE" }],
  },
  {
    id: "french",
    name: "Order 310, French",
    note: "Soviet passports for travel abroad, and the forms still in use in 1997.",
    source: ORDER_310,
    sourceLabel: "Interior Ministry order 310 of 26 May 1997, French samples",
    letters: {
      ...BASE, ё: "E", ж: "J", й: "I", у: "OU", ц: "TS", ч: "TCH", ш: "CH", щ: "CHTCH", ъ: "", ю: "IOU", я: "IA",
    },
    exceptions: [
      { letter: "г", before: "еиы", latin: "GU" },
      { letter: "с", after: VOWELS, before: VOWELS, latin: "SS" },
      { letter: "н", after: "и", before: "", latin: "NE" },
      { letter: "е", after: "ь", latin: "IE" },
    ],
  },
  {
    id: "bgn",
    name: "BGN/PCGN Tajik",
    note: "British and US government maps and lists. Accents dropped, as on a ticket.",
    source: "https://assets.publishing.service.gov.uk/media/634e72918fa8f534627a6e60/ROMANIZATION_OF_TAJIK-2022.pdf",
    sourceLabel: "Romanization of Tajik, 1994 system, checked September 2022",
    letters: {
      ...BASE, ё: "YO", й: "Y", ц: "S", щ: "SH", ъ: "", ы: "I", ю: "YU", я: "YA",
      ғ: "GH", ӣ: "I", қ: "Q", ӯ: "U", ҳ: "H", ҷ: "J",
    },
    exceptions: [{ letter: "ц", after: VOWELS, before: VOWELS, latin: "TS" }],
  },
  {
    id: "bgnru",
    name: "BGN/PCGN Russian",
    note: "The same offices, for Russian text. Accents dropped.",
    source: WIKIPEDIA,
    sourceLabel: "Romanization of Russian, BGN/PCGN column",
    letters: { ...BASE, ё: "E", й: "Y", ц: "TS", ъ: "", ю: "YU", я: "YA" },
    exceptions: ["е", "ё"].map((letter) => ({ letter, after: `^${VOWELS}йъь`, latin: "YE" })),
  },
  {
    id: "iso9",
    name: "ISO 9",
    note: "Libraries and some diplomas. Accents dropped.",
    source: WIKIPEDIA,
    sourceLabel: "Romanization of Russian, ISO 9:1995 column",
    letters: { ...BASE, ё: "E", ж: "Z", й: "J", х: "H", ц: "C", ч: "C", ш: "S", щ: "S", ъ: "", ю: "U", я: "A" },
  },
];

/**
 * How Tajik letters are commonly written in a Russian-language document.
 * This is usage (Тоҷикистон, Таджикистан), not a published table, and the page says so.
 */
export const RUSSIAN_RESPELLING = { ҷ: "дж", ҳ: "х", қ: "к", ғ: "г", ӯ: "у", ӣ: "и", ў: "у" };

/** Tajik letters with no row in the ICAO table. */
export const ICAO_GAPS = ["ҳ", "қ", "ҷ", "ӯ", "ӣ"];

export const KNOWN_LETTERS = new Set([...Object.keys(BASE), ..."ёйцъюя", ...Object.keys(RUSSIAN_RESPELLING)]);

// "^" stands for the start of the word.
const fits = (exception, letters, i) =>
  exception.letter === letters[i]
  && (exception.after === undefined || exception.after.includes(letters[i - 1] ?? "^"))
  && (exception.before === undefined || (exception.before === "" ? i === letters.length - 1 : exception.before.includes(letters[i + 1] ?? "$")));

const latinFor = (rule, letters, i) =>
  rule.exceptions?.find((exception) => fits(exception, letters, i))?.latin ?? rule.letters[letters[i]];

/**
 * Every documented Latin spelling of the letter at position i.
 * Returns [{ latin, rules: [{ id, viaRussian }] }], direct readings first.
 */
export function spellingsOf(letters, i = 0) {
  const found = new Map();
  const add = (latin, id, viaRussian) => {
    if (latin === undefined) return;
    const entry = found.get(latin) ?? { latin, rules: [] };
    if (!entry.rules.some((rule) => rule.id === id)) entry.rules.push({ id, viaRussian });
    found.set(latin, entry);
  };
  for (const rule of RULES) add(latinFor(rule, letters, i), rule.id, false);
  const russian = RUSSIAN_RESPELLING[letters[i]];
  if (russian) for (const rule of RULES) add([...russian].map((char) => rule.letters[char]).join(""), rule.id, true);
  return [...found.values()];
}

/** The whole word under one system, or null where its table has no row for a letter. */
export function spellWith(rule, word, viaRussian = false) {
  const letters = [...word].flatMap((char) => (viaRussian && RUSSIAN_RESPELLING[char] ? [...RUSSIAN_RESPELLING[char]] : [char]));
  const pieces = letters.map((_, i) => latinFor(rule, letters, i));
  return pieces.includes(undefined) ? null : pieces.join("");
}

export const ruleById = (id) => RULES.find((rule) => rule.id === id);
