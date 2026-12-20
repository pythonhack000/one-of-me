import assert from "node:assert/strict";
import { test } from "node:test";
import { readNameRule } from "../js/published-rules.js";

const card = (surname, given, patronymic = "absent 0", order = "same") => `surname ${surname}, given ${given}, patronymic ${patronymic}, order ${order}`;

test("SSA treats a rule-made spelling as minor", () => {
  assert.equal(readNameRule("ssa", card("rule 1", "same 0")).outcome, "accepted");
});

test("SSA staff who are unsure go to major, so a slip is not waved through", () => {
  const answer = readNameRule("ssa", card("rule 1", "unexplained 1"));
  assert.equal(answer.outcome, "unclear");
  assert.match(answer.reasons[1].quote, /not sure/);
});

test("HM Passport Office wants evidence for a rule and a correction for a slip", () => {
  assert.equal(readNameRule("hmpo", card("rule 1", "rule 1")).outcome, "evidence");
  assert.equal(readNameRule("hmpo", card("rule 1", "unexplained 1")).outcome, "change");
});

test("HM Passport Office accepts an extra patronymic and another word order", () => {
  assert.equal(readNameRule("hmpo", card("same 0", "same 0", "missing 0", "different")).outcome, "accepted");
});

test("a name sent in place of a card is refused", () => {
  assert.equal(readNameRule("ssa", "Is KHOJAEV the same as KHODZHAEV?").ok, false);
  assert.equal(readNameRule("bank", card("same 0", "same 0")).ok, false);
});
