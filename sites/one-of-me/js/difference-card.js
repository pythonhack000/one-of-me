// The only thing this page sends to another site: how two spellings differ, without the name.
// Text form: "surname rule 1, given same 0, patronymic missing 0, order same"

export const CARD_PARTS = ["surname", "given", "patronymic"];
export const RELATIONS = ["same", "absent", "rule", "initial", "missing", "unexplained", "other"];

const PART = `(${RELATIONS.join("|")}) (\\d{1,2})`;
const CARD = new RegExp(`^surname ${PART}, given ${PART}, patronymic ${PART}, order (same|different)$`);

/** Reduces a comparison from compare.js to the card. */
export function cardOf(comparison) {
  const parts = CARD_PARTS.map((name) => {
    const { relation, letters } = comparison.parts[name] ?? { relation: "absent", letters: 0 };
    return [name, { relation, letters }];
  });
  return { ...Object.fromEntries(parts), order: comparison.order };
}

export const cardText = (card) =>
  [...CARD_PARTS.map((name) => `${name} ${card[name].relation} ${card[name].letters}`), `order ${card.order}`].join(", ");

/** Reads the text form. Returns null for anything that is not exactly a card. */
export function parseCard(text) {
  const match = CARD.exec(String(text).trim());
  if (!match) return null;
  const [, surname, a, given, b, patronymic, c, order] = match;
  return {
    surname: { relation: surname, letters: Number(a) },
    given: { relation: given, letters: Number(b) },
    patronymic: { relation: patronymic, letters: Number(c) },
    order,
  };
}
