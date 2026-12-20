// What two offices publish about a name that differs between papers.
// Every quote was copied from the page named in `source` on the date in `read`.

import { CARD_PARTS, RELATIONS, parseCard } from "./difference-card.js";

const READ = "20 December 2026";
const SEVERITY = ["accepted", "evidence", "unclear", "change"];

const PART_NAMES = { surname: "surname", given: "given name", patronymic: "patronymic" };

const SSA = {
  id: "ssa",
  name: "US Social Security Administration",
  scope: "Claims where the name on foreign evidence differs from the name in SSA's records.",
  source: { title: "POMS GN 00307.101, Name Discrepancies Involving Foreign Evidence", url: "https://secure.ssa.gov/poms.nsf/lnx/0200307101", read: READ },
  headlines: {
    accepted: "Staff are told to treat a different spelling of the same name as a minor difference.",
    unclear: "The instructions do not settle this one, and staff who are unsure must treat it as major.",
    change: "This counts as a major difference, so expect them to ask for more evidence.",
  },
  bring: {
    accepted: ["the statement that shows which rule made each letter"],
    unclear: ["the statement", "a paper that shows both spellings, if you have one"],
    change: ["evidence that shows why the names differ"],
  },
  judge(relation, parts) {
    const label = parts.map((part) => PART_NAMES[part]).join(" and ");
    const are = parts.length > 1 ? "are" : "is";
    if (relation === "rule") {
      return { outcome: "accepted", text: `The ${label} ${are} the same in another spelling, which is on their list of minor differences. A minor one`, quote: "is obvious, easily explainable, and raises no doubt that the record pertains to the claimant.", section: "Section B.2 and the chart in C" };
    }
    if (relation === "unexplained") {
      return { outcome: "unclear", text: `No spelling rule explains the ${label}, so it may not look easily explainable.`, quote: "If you are not sure whether a difference is material (major) or immaterial (minor), treat the difference as material (major).", section: "Section E" };
    }
    if (relation === "other") return { outcome: "change", text: `A different ${label} is on their list of major differences.`, section: "Section D" };
    if (relation === "missing" && parts.includes("given")) return { outcome: "change", text: "A record with no given name is on their list of major differences.", section: "Section D" };
    if (relation === "missing" || relation === "initial") return { outcome: "unclear", text: `Their lists do not mention a ${label} that is ${relation === "missing" ? "missing" : "only an initial"}. They say other types exist.`, section: "Sections C and D" };
    return null;
  },
  order: { outcome: "unclear", text: "Word order is not on either list. The page does note that some countries print the surname first.", section: "Note in section C" },
};

const HMPO = {
  id: "hmpo",
  name: "HM Passport Office",
  scope: "British passport applications where a foreign passport or document shows the name differently.",
  source: { title: "Names: aligning names on foreign documents, caseworker guidance", url: "https://www.gov.uk/government/publications/names-aligning-names-on-foreign-documents-caseworker-guidance/names-aligning-names-on-foreign-documents-accessible", read: READ },
  headlines: {
    accepted: "Their guidance accepts this difference.",
    evidence: "They can accept this, but you have to show why the spelling differs.",
    unclear: "The caseworker decides this one.",
    change: "They will ask you to make the names match first.",
  },
  bring: {
    accepted: ["the foreign passport"],
    evidence: ["the foreign passport", "the statement with the rule behind each letter", "something official from the country that issued the passport"],
    unclear: ["both papers"],
    change: ["the corrected paper, or official proof that it cannot be corrected"],
  },
  judge(relation, parts) {
    const label = parts.map((part) => PART_NAMES[part]).join(" and ");
    const are = parts.length > 1 ? "are" : "is";
    if (relation === "rule") {
      return { outcome: "evidence", text: `For the ${label}, the caseworker checks whether naming conventions explain the difference, for example`, quote: "where a Latin spelling changes the spelling of a name.", section: "Section 9.9" };
    }
    if (relation === "unexplained") {
      return { outcome: "change", text: `The ${label} would be handled as a spelling error. The caseworker`, quote: "must ask the customer to amend the name on the documents or provide evidence showing they meet an exception.", section: "Section 9.2" };
    }
    if (relation === "initial") return { outcome: "change", text: "An initial has to be aligned, unless the full name did not fit on the document.", section: "Section 9.5" };
    if (relation === "missing" && parts.join() === "patronymic") return { outcome: "accepted", text: "When only the patronymic is extra on the foreign document, the caseworker", quote: "must not ask the customer to align their foreign document.", section: "Section 9.7" };
    if (relation === "other" || relation === "missing") return { outcome: "change", text: `A different or absent ${label} has to be aligned, or explained with official evidence.`, section: "Section 9.9" };
    return null;
  },
  order: { outcome: "accepted", text: "A different word order is accepted when the machine-readable lines of the foreign passport match your application.", section: "Section 9.3" },
};

export const OFFICES = [SSA, HMPO];

const worst = (outcomes) => outcomes.reduce((a, b) => (SEVERITY.indexOf(b) > SEVERITY.indexOf(a) ? b : a), "accepted");

/** Answers one difference card for one office. */
export function readNameRule(institution, cardTextValue) {
  const office = OFFICES.find(({ id }) => id === institution);
  if (!office) return { ok: false, reason: `This desk has rules for ${OFFICES.map(({ id }) => id).join(" and ")} only.` };
  const card = parseCard(cardTextValue);
  if (!card) return { ok: false, reason: "That is not a difference card. Send only the line the calling page shows, with no names in it." };
  const judged = RELATIONS.map((relation) => [relation, CARD_PARTS.filter((part) => card[part].relation === relation)])
    .filter(([, parts]) => parts.length).map(([relation, parts]) => office.judge(relation, parts)).filter(Boolean);
  if (card.order === "different") judged.push(office.order);
  if (!judged.length) {
    return { ok: true, institution, outcome: "accepted", headline: "The two spellings are the same, so there is nothing to explain.", reasons: [], bring: [], source: office.source };
  }
  const outcome = worst(judged.map((item) => item.outcome));
  return {
    ok: true,
    institution,
    outcome,
    headline: office.headlines[outcome],
    reasons: judged.map(({ text, quote = "", section }) => ({ text, quote, section })),
    bring: office.bring[outcome],
    source: office.source,
  };
}
