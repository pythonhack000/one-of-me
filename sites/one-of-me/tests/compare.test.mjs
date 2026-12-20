import assert from "node:assert/strict";
import { test } from "node:test";
import { alignWord, compareDocuments, readDocument, unknownLetters, verdictOf } from "../js/compare.js";
import { cardOf, cardText, parseCard } from "../js/difference-card.js";
import { findings } from "../js/explain.js";
import { ICAO_GAPS, ruleById, spellWith } from "../js/spelling-rules.js";

const NAME = { surname: "Хоҷаев", given: "Ҷамшед", patronymic: "Юсуфович" };
const pieces = (columns) => columns.map(({ latin }) => latin);
const pair = (a, b, name = NAME) => compareDocuments(name, readDocument(name, a), readDocument(name, b));

test("the ICAO table has no row for the Tajik letters it misses", () => {
  for (const letter of ICAO_GAPS) assert.equal(spellWith(ruleById("icao"), letter), null);
});

test("each passport era spells the same word its own way", () => {
  assert.equal(spellWith(ruleById("icao"), "юсуфович"), "IUSUFOVICH");
  assert.equal(spellWith(ruleById("ru1997"), "юсуфович"), "YUSUFOVICH");
  assert.equal(spellWith(ruleById("ru2010"), "цой"), "TCOI");
  assert.equal(spellWith(ruleById("icao"), "хоҷаев", true), "KHODZHAEV");
  assert.equal(spellWith(ruleById("ru1997"), "васильев"), "VASILYEV");
  assert.equal(spellWith(ruleById("bgnru"), "хоҷаев", true), "KHODZHAYEV");
});

test("a spelling is split under the letters it came from", () => {
  assert.deepEqual(pieces(alignWord("Хоҷаев", "KHODZHAEV").columns), ["KH", "O", "DZH", "A", "E", "V"]);
  assert.deepEqual(pieces(alignWord("Хоҷаев", "Khojaev").columns), ["KH", "O", "J", "A", "E", "V"]);
});

test("a letter no table explains is marked and the rest stays explained", () => {
  const { columns } = alignWord("Хоҷаев", "KHOJAOV");
  assert.deepEqual(columns.filter(({ rules }) => !rules.length).map(({ letter, latin }) => [letter, latin]), [["е", "O"]]);
});

test("two rule-made spellings are related by rule", () => {
  const result = pair("KHODZHAEV DZHAMSHED", "KHOJAEV JAMSHED");
  assert.equal(result.parts.surname.relation, "rule");
  assert.equal(result.parts.surname.letters, 1);
  assert.equal(verdictOf(result), "rule");
});

test("a typing slip is not excused as a rule", () => {
  const result = pair("KHOJAEV JAMSHED", "KHOJAEV JAMSHEB");
  assert.equal(result.parts.given.relation, "unexplained");
  assert.equal(verdictOf(result), "unexplained");
});

test("word order and a missing patronymic are noticed", () => {
  const result = pair("KHOJAEV JAMSHED", "Jamshed Yusufovich Khojaev");
  assert.equal(result.order, "different");
  assert.equal(result.parts.patronymic.relation, "missing");
});

test("an initial is an initial", () => {
  assert.equal(pair("KHOJAEV JAMSHED", "KHOJAEV J.").parts.given.relation, "initial");
});

test("another person's name is not forced to fit", () => {
  assert.equal(verdictOf(pair("KHOJAEV JAMSHED", "PETROV SERGEI")), "other");
});

test("identical spellings need nothing", () => {
  assert.equal(verdictOf(pair("KHOJAEV JAMSHED", "Khojaev Jamshed")), "same");
});

test("the card that leaves the page has no letter of the name in it", () => {
  const card = cardText(cardOf(pair("KHODZHAEV DZHAMSHED", "KHOJAEV JAMSHED"))).toUpperCase();
  for (const word of ["KHO", "JAM", "HAEV", "ХОҶ", "ҶАМ"]) assert.ok(!card.includes(word), word);
});

test("letters outside the three alphabets are named, not guessed", () => {
  assert.deepEqual(unknownLetters("Өмүрбек"), ["ө", "ү"]);
});

test("random input never throws", () => {
  for (const text of ["", " ", "<<<", "A", "X".repeat(300), "Ж", "🙂"]) assert.ok(readDocument(NAME, text));
});

test("the French samples in order 310 come out as the order prints them", () => {
  const french = ruleById("french");
  for (const [word, latin] of [["гусев", "GOUSSEV"], ["васин", "VASSINE"], ["васильев", "VASSILIEV"], ["гирев", "GUIREV"]]) {
    assert.equal(spellWith(french, word), latin);
  }
  assert.equal(spellWith(french, "хоҷаев", true), "KHODJAEV");
});

test("a card survives the trip to another site and back", () => {
  const card = cardOf(pair("KHOJAEV JAMSHED", "Jamshed Yusufovich Khodjaev"));
  assert.deepEqual(parseCard(cardText(card)), card);
  assert.ok(cardText(card).length < 100);
});

test("a card with anything extra in it is refused", () => {
  assert.equal(parseCard("surname rule 1, given same 0, patronymic absent 0, order same, name KHOJAEV"), null);
  assert.equal(parseCard(""), null);
});

test("findings name the mistake first and never call a pair with one the same name", () => {
  const of = (a, b) => findings(pair(a, b), "Passport");
  assert.deepEqual(of("KHOJAEV JAMSHED", "KHODZHAEV JAMSHED"), ["Same name. Published rules explain the 1 letter that differs."]);
  assert.deepEqual(of("KHODZHAEV JAMSHET", "KHOJAEV JAMSHED"), ["No rule explains 1 letter. It looks like a typing mistake.", "Published rules explain 1 other letter."]);
});
