// What the assistant may do on this page. Each action calls the method the page's own buttons call.
import { App } from "./js/page.js";
import { DESKS } from "./js/desks.js";
import { explainLetterAction, explainSpellingsAction } from "./js/shared-actions.js";

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };

export function registerActions(actions) {
  actions.register({
    name: "read_comparison",
    description: "Read the comparison on the page: for each paper, what differs from the reference paper, the rule behind each letter, and the difference card to send to an office. The name itself is left out on purpose. Call it before answering about the visitor's papers, again in each turn.",
    effect: "read",
    inputSchema: NO_INPUT,
    execute: () => App.page.summary(),
  });
  actions.register({ ...explainLetterAction, availability: "local-only" });
  actions.register({ ...explainSpellingsAction, availability: "local-only" });
  actions.register({
    name: "add_rule_to_statement",
    description: "Ask one office about one paper and put its own answer, with the source, on the printable statement. Call it only when the visitor asks for that. The browser shows the visitor what is sent and asks them first.",
    // Marked irreversible so the visitor confirms before anything leaves for another site.
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["office", "documentId"],
      properties: {
        office: { type: "string", enum: DESKS.map(({ id }) => id), description: "Office id from website_read_comparison." },
        documentId: { type: "string", maxLength: 8, description: "documentId from website_read_comparison." },
      },
    },
    execute: async ({ office, documentId }) => {
      const result = await App.page.ask(office, documentId);
      if (!result.ok) return result;
      App.page.addAnswer(result.answer);
      const { outcome, headline, source } = result.answer;
      return { ok: true, added: { outcome, headline, source } };
    },
  });
}
