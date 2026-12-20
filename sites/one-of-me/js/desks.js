// Offices this page can ask. Each one lives on another origin and answers through its own action bridge.

import { ActionBridgeClient } from "../runtime/action-transport.js";

export const DESKS = [
  {
    id: "ssa",
    name: "US Social Security",
    about: "For a claim where a foreign document does not match their record.",
    origin: "{{RULE_DESK}}",
    institution: "ssa",
  },
  {
    id: "hmpo",
    name: "HM Passport Office",
    about: "For a British passport application with a foreign passport.",
    origin: "{{RULE_DESK}}",
    institution: "hmpo",
  },
  {
    id: "anzob",
    name: "Anzob Air",
    about: "Made-up airline. For a ticket that does not match the passport.",
    origin: "{{ANZOB_AIR}}",
    institution: "anzob",
  },
];

export const deskById = (id) => DESKS.find((desk) => desk.id === id);

export const deskHost = (desk) => new URL(desk.origin).host;

const OUTCOMES = new Set(["accepted", "evidence", "change", "unclear"]);

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
const isSafeLink = ({ protocol, hostname }) => protocol === "https:" || LOOPBACK.includes(hostname);

/** A partner's reply is data from another site, so only the expected shape gets through. */
function readReply(reply) {
  if (!reply?.ok) throw new Error(reply?.reason ?? "The office sent an answer this page cannot read.");
  const { outcome, headline, reasons, bring, source } = reply;
  const address = new URL(source.url);
  if (!OUTCOMES.has(outcome) || typeof headline !== "string" || !Array.isArray(reasons) || !Array.isArray(bring) || !isSafeLink(address)) {
    throw new Error("The office sent an answer this page cannot read.");
  }
  return {
    outcome,
    headline,
    reasons: reasons.map(({ text, quote, section }) => ({ text: String(text), quote: quote ? String(quote) : "", section: section ? String(section) : "" })),
    bring: bring.map(String),
    source: { title: String(source.title), url: address.href, read: String(source.read) },
  };
}

/** Sends the card to the office and returns its answer. Call it only after the visitor agreed. */
export async function askDesk(desk, card) {
  const client = new ActionBridgeClient(`${desk.origin}/bridge/action-bridge.html`, desk.name);
  try {
    await client.connect();
    return readReply(await client.request("execute", {
      name: "read_name_rule",
      args: { institution: desk.institution, card },
      requestId: crypto.randomUUID(),
      slyData: {},
    }));
  } finally {
    client.dispose();
  }
}
