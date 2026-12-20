import { compareDocuments, readDocument, unknownLetters, verdictOf, PARTS, cleanLatin, cleanOriginal } from "./compare.js";
import { cardOf, cardText } from "./difference-card.js";
import { DESKS, askDesk, deskById, deskHost } from "./desks.js";
import { el } from "./dom.js";
import { differencesIn, findings } from "./explain.js";
import { renderLoom, threadLoom } from "./loom.js";
import { renderRules } from "./rules-table.js";
import { renderStatement } from "./statement.js";

// An invented person. The ticket has a deliberate slip that no table explains.
const EXAMPLE = {
  original: { surname: "Хоҷаев", given: "Ҷамшед", patronymic: "" },
  documents: [
    { id: "d1", label: "Passport", printed: "KHODZHAEV DZHAMSHED" },
    { id: "d2", label: "Diploma", printed: "Khojaev Jamshed" },
    { id: "d3", label: "Soviet passport", printed: "KHODJAEV DJAMCHED" },
    { id: "d4", label: "Plane ticket", printed: "KHODZHAEV DZHAMSHET" },
  ],
};
const BLANK = {
  original: { surname: "", given: "", patronymic: "" },
  documents: [{ id: "d1", label: "Passport", printed: "" }, { id: "d2", label: "Ticket", printed: "" }],
};
const MAX_DOCUMENTS = 6;
const MIN_NAME_PIECE = 3;
const TAJIK_KEYS = ["ғ", "ӣ", "қ", "ӯ", "ҳ", "ҷ"];
const OUTCOME_WORDS = { accepted: "Their rules allow it", evidence: "They want proof", change: "Not as it is", unclear: "Their staff decide" };

const $ = (selector) => document.querySelector(selector);

function derive(base) {
  const ready = Boolean(base.original.surname.trim()) && unknownLetters(Object.values(base.original).join("")).length === 0;
  const read = base.documents.map((document) => ({
    document,
    reading: ready && cleanLatin(document.printed) ? readDocument(base.original, document.printed) : null,
  }));
  const reference = read.find(({ document }) => document.id === base.referenceId);
  const readings = read.map((entry) => ({
    ...entry,
    comparison: entry !== reference && entry.reading && reference.reading ? compareDocuments(base.original, entry.reading, reference.reading) : null,
  }));
  return { ...base, readings };
}

/** The page's state and everything that changes it. The assistant calls the same methods as the buttons. */
class NamePage {
  constructor() {
    this.state = derive({ ...EXAMPLE, referenceId: "d1", answers: [], replies: {}, askedId: "d2" });
  }

  set(change) {
    this.state = derive({ ...this.state, ...change });
    this.render();
  }

  // Answers were given for an older comparison, so any edit to a name removes them.
  editOriginal(original) {
    this.set({ original, answers: [], replies: {} });
  }

  editDocument(id, change) {
    const documents = this.state.documents.map((document) => (document.id === id ? { ...document, ...change } : document));
    this.set("printed" in change ? { documents, answers: [], replies: {} } : { documents });
  }

  addDocument() {
    const next = Math.max(...this.state.documents.map(({ id }) => Number(id.slice(1)))) + 1;
    this.set({ documents: [...this.state.documents, { id: `d${next}`, label: `Document ${next}`, printed: "" }] });
  }

  removeDocument(id) {
    const documents = this.state.documents.filter((document) => document.id !== id);
    const referenceId = this.state.referenceId === id ? documents[0].id : this.state.referenceId;
    this.set({ documents, referenceId, answers: [], replies: {} });
  }

  chooseReference(id) {
    this.set({ referenceId: id, answers: [], replies: {} });
  }

  clear() {
    this.set({ ...BLANK, referenceId: "d1", askedId: "d2", answers: [], replies: {} });
  }

  entry(documentId) {
    return this.state.readings.find(({ document }) => document.id === documentId);
  }

  cardFor(documentId) {
    const comparison = this.entry(documentId)?.comparison;
    return comparison ? cardText(cardOf(comparison)) : null;
  }

  /** What the assistant may know: which letters differ and why. Never the name. */
  summary() {
    const reference = this.entry(this.state.referenceId);
    return {
      comparedWith: reference.document.label,
      papers: this.state.readings.filter(({ comparison }) => comparison).map(({ document, reading, comparison }) => ({
        documentId: document.id,
        paper: document.label,
        verdict: verdictOf(comparison),
        findings: findings(comparison, reference.document.label),
        letters: differencesIn(comparison, reading, reference.reading),
        card: cardText(cardOf(comparison)),
      })),
      offices: DESKS.map(({ id, name, about, institution }) => ({ id, name, about, institution })),
      onStatement: this.state.answers.map(({ deskId, documentId }) => ({ deskId, documentId })),
    };
  }

  /** True when text meant for another site contains any part of a name typed here. */
  leaksName(text) {
    const pieces = [...PARTS.map((part) => this.state.original[part]), ...this.state.documents.flatMap(({ printed }) => printed.split(/[\s,/<.-]+/))];
    const latin = cleanLatin(text);
    const original = cleanOriginal(text);
    return pieces.some((piece) => {
      const inLatin = cleanLatin(piece);
      const inOriginal = cleanOriginal(piece);
      return (inLatin.length >= MIN_NAME_PIECE && latin.includes(inLatin)) || (inOriginal.length >= MIN_NAME_PIECE && /[а-яёғӣқӯҳҷ]/.test(inOriginal) && original.includes(inOriginal));
    });
  }

  /** Asks one office about one paper. The visitor has already agreed to send the card. */
  async ask(deskId, documentId) {
    const desk = deskById(deskId);
    const card = this.cardFor(documentId);
    if (!desk || !card) return { ok: false, reason: "There is no comparison for that paper yet." };
    const reply = await askDesk(desk, card);
    // The visitor may have edited the name while the office was answering.
    if (this.cardFor(documentId) !== card) return { ok: false, reason: "The name changed while the office was answering. Ask again." };
    return { ok: true, answer: { ...reply, deskId, documentId, office: desk.name } };
  }

  addAnswer(answer) {
    const others = this.state.answers.filter(({ deskId, documentId }) => deskId !== answer.deskId || documentId !== answer.documentId);
    this.set({ answers: [...others, answer] });
  }

  render() {
    const { state } = this;
    renderLoom($("#loom"), state, {
      edit: (id, change) => this.editDocument(id, change),
      choose: (id) => this.chooseReference(id),
      remove: (id) => this.removeDocument(id),
    });
    this.renderNote();
    this.renderAsk();
    renderStatement($("#paper"), state);
    $("#add-document").disabled = state.documents.length >= MAX_DOCUMENTS;
    $("#print").disabled = !state.readings.some(({ comparison }) => comparison);
  }

  renderNote() {
    const { original } = this.state;
    const odd = unknownLetters(Object.values(original).join(""));
    const note = $("#original-note");
    note.textContent = odd.length
      ? `This page has rules for Russian and Tajik letters. It cannot read ${odd.join(" ")}.`
      : original.surname.trim() ? "" : "Start with the surname as it is written in Cyrillic.";
  }

  renderAsk() {
    const { state } = this;
    const papers = state.readings.filter(({ comparison }) => comparison);
    const askedId = papers.some(({ document }) => document.id === state.askedId) ? state.askedId : papers[0]?.document.id;
    $("#ask-document").replaceChildren(...papers.map(({ document }) => el("option", { value: document.id, selected: document.id === askedId }, document.label)));
    $("#ask-document").disabled = !papers.length;
    $("#card").textContent = askedId ? this.cardFor(askedId) : "Fill in two papers first.";
    $("#desks").replaceChildren(...DESKS.map((desk) => this.deskRow(desk, askedId)));
  }

  deskRow(desk, documentId) {
    const reply = this.state.replies[`${desk.id}:${documentId}`];
    const waiting = reply?.waiting;
    const added = this.state.answers.some((answer) => answer.deskId === desk.id && answer.documentId === documentId);
    return el("div", { class: "desk", "aria-busy": waiting ? "true" : "false" },
      el("div", { class: "desk-head" },
        el("div", {}, el("h3", {}, desk.name), el("p", {}, desk.about)),
        el("button", { type: "button", disabled: !documentId || waiting, "aria-label": `Ask ${desk.name}`, onclick: () => this.askFromButton(desk, documentId) }, waiting ? "Asking" : "Ask")),
      reply?.error ? el("p", { class: "failed", role: "alert" }, reply.error) : null,
      reply?.answer ? el("div", { class: "answer", role: "status" },
        el("p", { class: `outcome ${reply.answer.outcome}` }, OUTCOME_WORDS[reply.answer.outcome]),
        el("p", { class: "headline" }, reply.answer.headline),
        reply.answer.reasons.map(({ text, quote, section }) => el("p", {}, text, quote ? el("q", {}, quote) : null, section ? el("small", {}, ` ${section}`) : null)),
        reply.answer.bring.length ? el("p", {}, `Take with you: ${reply.answer.bring.join("; ")}.`) : null,
        el("p", { class: "note" }, el("a", { href: reply.answer.source.url, rel: "noopener" }, reply.answer.source.title), `, read ${reply.answer.source.read}`),
        el("button", { type: "button", class: "plain", disabled: added, onclick: () => this.addAnswer(reply.answer) }, added ? "On the statement" : "Add to the statement")) : null);
  }

  setReply(key, reply) {
    this.set({ replies: { ...this.state.replies, [key]: reply } });
  }

  async askFromButton(desk, documentId) {
    const key = `${desk.id}:${documentId}`;
    if (!await confirmSending(desk, this.cardFor(documentId))) return;
    this.setReply(key, { waiting: true });
    try {
      const result = await this.ask(desk.id, documentId);
      this.setReply(key, result.ok ? { answer: result.answer } : { error: result.reason });
    } catch (error) {
      console.error("Asking the office failed", error);
      this.setReply(key, { error: `${deskHost(desk)} did not answer. Nothing was added. Try again in a minute.` });
    }
  }
}

/** The visitor sees the exact text before it goes to another site. */
function confirmSending(desk, card) {
  return new Promise((resolve) => {
    const dialog = el("dialog", { class: "send", "aria-labelledby": "send-title" },
      el("h2", { id: "send-title", tabindex: "-1", autofocus: true }, `Send this to ${desk.name}?`),
      el("p", {}, `It goes to ${deskHost(desk)}:`),
      el("p", { class: "card" }, card),
      el("p", {}, "Your name is not in it."),
      el("form", { method: "dialog" }, el("button", { value: "send" }, "Send the card"), el("button", { value: "", class: "plain" }, "Don't send")));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "send"); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function wireOriginal(page) {
  const form = $("#original");
  let last = form.elements.surname;
  const read = () => Object.fromEntries(PARTS.map((part) => [part, form.elements[part].value]));
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("focusin", (event) => { if (event.target.matches("input")) last = event.target; });
  form.addEventListener("input", () => page.editOriginal(read()));
  form.querySelector(".keys").append(...TAJIK_KEYS.map((key) => el("button", {
    type: "button", class: "plain", lang: "tg", "aria-label": `Type ${key}`,
    onclick: () => {
      last.setRangeText(last.selectionStart === 0 ? key.toUpperCase() : key, last.selectionStart, last.selectionEnd, "end");
      last.focus();
      page.editOriginal(read());
    },
  }, key)));
  return () => { for (const part of PARTS) form.elements[part].value = page.state.original[part]; };
}

function start() {
  const page = new NamePage();
  const fill = wireOriginal(page);
  fill();
  renderRules($("#rules-table"));
  $("#add-document").addEventListener("click", () => {
    page.addDocument();
    $("#loom .row:last-child .printed").focus();
  });
  $("#clear").addEventListener("click", () => {
    page.clear();
    fill();
    $("#clear").hidden = true;
    $("#original").elements.surname.focus();
  });
  $("#ask-document").addEventListener("change", (event) => page.set({ askedId: event.target.value }));
  $("#print").addEventListener("click", () => window.print());
  page.render();
  document.fonts.ready.then(() => threadLoom($("#loom")));
  return page;
}

export class App {
  static page = start();
}
