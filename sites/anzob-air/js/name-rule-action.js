// The one question this site answers, for its own assistant and for assistants on other sites.
import { readNameRule } from "./ticket-policy.js";

export const readNameRuleAction = {
  name: "read_name_rule",
  description: "Find what the airline does about this kind of difference between a ticket and a passport. Takes a difference card, never a name. Changes nothing.",
  effect: "read",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["institution", "card"],
    properties: {
      institution: { type: "string", enum: ["anzob"], description: "The office." },
      card: { type: "string", minLength: 1, maxLength: 140, description: "The difference card, copied exactly." },
    },
  },
  execute: ({ institution, card }) => readNameRule(institution, card, new URL("../", import.meta.url).href),
};
