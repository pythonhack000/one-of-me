import { OFFICES, readNameRule } from "./published-rules.js";

const KINDS = [
  ["A published rule explains every differing letter", "surname rule 1, given same 0, patronymic absent 0, order same"],
  ["A letter that no rule explains", "surname unexplained 1, given same 0, patronymic absent 0, order same"],
  ["A patronymic on one paper only", "surname same 0, given same 0, patronymic missing 0, order same"],
  ["An initial in place of the given name", "surname same 0, given initial 0, patronymic absent 0, order same"],
  ["The same words in another order", "surname same 0, given same 0, patronymic absent 0, order different"],
  ["A different surname", "surname other 0, given same 0, patronymic absent 0, order same"],
];

const cell = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

function officeAnswer(office, card) {
  const answer = readNameRule(office.id, card);
  const section = document.createElement("section");
  const link = Object.assign(cell("a", answer.source.title), { href: answer.source.url });
  section.append(cell("h2", office.name), cell("p", office.scope), Object.assign(cell("p", answer.headline), { className: "headline" }));
  for (const { text, quote, section: place } of answer.reasons) {
    section.append(cell("p", text));
    if (quote) section.append(cell("blockquote", `“${quote}”`));
    section.append(Object.assign(cell("p", place), { className: "place" }));
  }
  section.append(link);
  return section;
}

const select = document.querySelector("#difference");
select.append(...KINDS.map(([label, card]) => Object.assign(cell("option", label), { value: card })));
const show = () => document.querySelector("#answers").replaceChildren(...OFFICES.map((office) => officeAnswer(office, select.value)));
select.addEventListener("change", show);
show();
