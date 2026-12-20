// Anzob Air is invented, and so is this policy. The page below is its only source.

import { CARD_PARTS, parseCard } from "./difference-card.js";

const NOTE_LIMIT = 3;
const SLIP_LIMIT = 1;

export const POLICY = [
  { id: "same", title: "Same spelling", text: "Nothing to do." },
  { id: "rule", title: `Up to ${NOTE_LIMIT} letters, each explained by a published rule`, text: "We add a note to the booking. Free, until check-in closes." },
  { id: "longer", title: `More than ${NOTE_LIMIT} letters, each explained by a published rule`, text: "The airport desk checks both papers and adds the note. Come two hours before departure." },
  { id: "slip", title: `${SLIP_LIMIT} letter that no rule explains`, text: "We correct the ticket. Free once, up to 24 hours before departure." },
  { id: "middle", title: "Missing patronymic, an initial, or words in another order", text: "Fine as it is. Our tickets have room for a surname and one given name." },
  { id: "reissue", title: "Anything else", text: "The ticket has to be reissued. We do not transfer tickets to another person." },
];

const policy = (id) => POLICY.find((rule) => rule.id === id);

function ruleFor(card) {
  const parts = CARD_PARTS.map((part) => card[part]);
  const letters = (relation) => parts.filter((part) => part.relation === relation).reduce((sum, part) => sum + part.letters, 0);
  const named = [card.surname, card.given];
  if (parts.some(({ relation }) => relation === "other") || named.some(({ relation }) => relation === "missing")) return { outcome: "change", rule: policy("reissue") };
  // `letters` on an unexplained part counts its rule-made letters too, so a slip next to them goes to the desk.
  const unexplained = letters("unexplained");
  if (unexplained > SLIP_LIMIT) return { outcome: "change", rule: policy("reissue") };
  if (unexplained) return { outcome: "change", rule: policy("slip") };
  const explained = letters("rule");
  if (explained > NOTE_LIMIT) return { outcome: "evidence", rule: policy("longer") };
  if (explained) return { outcome: "accepted", rule: policy("rule") };
  const loose = card.order === "different" || parts.some(({ relation }) => relation === "missing" || relation === "initial");
  return { outcome: "accepted", rule: policy(loose ? "middle" : "same") };
}

const BRING = { accepted: ["your passport"], evidence: ["your passport", "the other paper", "the statement with the rule behind each letter"], change: ["your passport", "the booking code"] };

export function readNameRule(institution, cardTextValue, pageUrl) {
  const card = parseCard(cardTextValue);
  if (institution !== "anzob" || !card) return { ok: false, reason: "Send a difference card, with no names in it." };
  const { outcome, rule } = ruleFor(card);
  return {
    ok: true,
    institution,
    outcome,
    headline: rule.text,
    reasons: [{ text: "", quote: rule.title, section: "Names on tickets" }],
    bring: rule.id === "same" ? [] : BRING[outcome],
    source: { title: "Anzob Air, names on tickets (made-up policy)", url: pageUrl, read: "just now" },
  };
}
