import { POLICY } from "./ticket-policy.js";

const cell = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

document.querySelector("#policy").append(...POLICY.map(({ title, text }) => {
  const row = document.createElement("div");
  row.append(cell("dt", title), cell("dd", text));
  return row;
}));
