// Starts the Agentic Web runtime in the assistant section and puts this page's own checks in front of it.
import { App } from "./js/page.js";
import { deskById, deskHost } from "./js/desks.js";
import { el } from "./js/dom.js";

const GREETING = "I can read the comparison above, explain any letter, ask an office whether it accepts the difference, and add its rule to your statement.";
const status = document.querySelector("#assistant-status");
const guard = document.querySelector("#guard");

const needsKey = (engine) => !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");

function focusChat() {
  if (document.activeElement === document.body || !document.activeElement) document.querySelector("#ns-input")?.focus();
}

/** The confirmation for add_rule_to_statement, showing the exact card that will be sent. */
function confirmAdding(desk, { id, label }, card) {
  return new Promise((resolve) => {
    const dialog = el("dialog", { class: "send", "aria-labelledby": "add-title" },
      el("h2", { id: "add-title", tabindex: "-1", autofocus: true }, "Add this rule to your statement?"),
      el("p", {}, `${desk.name} (${deskHost(desk)}) gets this line about your ${label.toLowerCase()}:`),
      el("p", { class: "card" }, card),
      el("p", {}, "Its answer goes on the printable page. Your name is not sent."),
      el("p", { class: "note" }, `The assistant asked for: office ${desk.id}, document ${id}.`),
      el("form", { method: "dialog" }, el("button", { value: "add" }, "Ask and add"), el("button", { value: "", class: "plain" }, "Leave it")));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "add"); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function reviewWith(fallback) {
  return async (items) => {
    const own = items.filter(({ origin, action }) => origin === location.origin && action === "add_rule_to_statement");
    if (!own.length) return fallback(items);
    if (items.length > 1) throw new Error("Nothing ran. Adding a rule to the statement needs its own confirmation.");
    const { office, documentId } = own[0].arguments;
    const card = App.page.cardFor(documentId);
    if (!card) throw new Error("There is no comparison for that paper. Read the comparison again.");
    const confirmed = await confirmAdding(deskById(office), App.page.entry(documentId).document, card);
    focusChat();
    return confirmed;
  };
}

/**
 * Stops a request to another site when it contains a name typed on this page, whatever the model wrote.
 * "Always allow" is answered as "allow", because the runtime would skip this check for later requests.
 */
function consentWith(fallback) {
  return async (info) => {
    guard.hidden = true;
    if (App.page.leaksName(info.requestText ?? "")) {
      guard.textContent = `Stopped: the assistant tried to send a name from this page to ${info.peerOrigin}. Nothing was sent.`;
      guard.hidden = false;
      return "decline";
    }
    const answer = fallback(info);
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const title = cards[cards.length - 1]?.querySelector(".ns-consent-title");
    if (title) {
      title.parentElement.setAttribute("role", "group");
      title.parentElement.setAttribute("aria-label", title.textContent);
      title.tabIndex = -1;
      if (document.activeElement === document.body || document.activeElement?.closest("#agent-app")) title.focus();
    }
    const decision = await answer;
    focusChat();
    return decision === "always" ? "allow" : decision;
  };
}

async function start() {
  const base = new URL("./", import.meta.url).href;
  try {
    const { boot } = await import("./runtime/index.js");
    const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
    engine.onActionConfirm = reviewWith(engine.onActionConfirm);
    engine.onConsent = consentWith(engine.onConsent);
    const waiting = needsKey(engine);
    status.textContent = waiting ? "The assistant needs your AI provider key. Add it in the model settings below." : "The assistant is connected to this page.";
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (!waiting && first) first.textContent = GREETING;
  } catch (error) {
    status.textContent = "The assistant could not load. Everything above still works.";
    console.error("Assistant startup failed", error);
  }
}

await start();
