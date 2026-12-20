import assert from "node:assert/strict";
import { test } from "node:test";
import { readNameRule } from "../js/ticket-policy.js";

const ask = (surname, given, patronymic = "absent 0", order = "same") =>
  readNameRule("anzob", `surname ${surname}, given ${given}, patronymic ${patronymic}, order ${order}`, "http://localhost/");

test("three explained letters get a note, four go to the desk", () => {
  assert.equal(ask("rule 1", "rule 2").outcome, "accepted");
  assert.equal(ask("rule 2", "rule 2").outcome, "evidence");
});

test("one slip is corrected, two mean a new ticket", () => {
  assert.match(ask("same 0", "unexplained 1").headline, /correct the ticket/);
  assert.match(ask("same 0", "unexplained 2").headline, /reissued/);
});

test("another person's ticket is not transferred", () => {
  assert.match(ask("other 0", "same 0").headline, /reissued/);
  assert.match(ask("same 0", "missing 0").headline, /reissued/);
});

test("word order and a missing patronymic are fine", () => {
  assert.equal(ask("same 0", "same 0", "missing 0", "different").outcome, "accepted");
});
