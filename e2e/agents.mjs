// Drives the local build in Chrome with a scripted model in place of the AI provider.
// Run `npm start` in another terminal first, then `npm run e2e`.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const SITE = process.env.SITE_URL || "http://127.0.0.1:8080/";
const ROUTER = "https://api.otari.ai/**";

const call = (name, args) => ({ role: "assistant", content: null, tool_calls: [{ id: `call_${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
const say = (content) => ({ role: "assistant", content });

/** Answers model requests by agent: each agent has a list of replies, used in order. */
function scriptedModel(script) {
  const seen = [];
  const queues = structuredClone(script);
  return {
    seen,
    handle: async (route) => {
      const request = route.request();
      if (request.method() === "OPTIONS") {
        return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
      }
      const body = request.postDataJSON();
      const text = JSON.stringify(body.messages);
      const agent = [["name_guide", "You are the assistant on the One of Me website"], ["office_clerk", "You ask offices for"], ["letter_reader", "You explain single letters"], ["rule_reader", "You work at the Name Rule Desk"], ["ticket_clerk", "You are the ticket clerk"]].find(([, opening]) => text.includes(opening))[0];
      seen.push({ agent, text, tools: (body.tools ?? []).map((tool) => tool.function.name) });
      const message = queues[agent].shift() ?? say("Done.");
      const finish = message.tool_calls ? "tool_calls" : "stop";
      const headers = { "access-control-allow-origin": "*" };
      if (!body.stream) return route.fulfill({ headers, json: { id: "x", object: "chat.completion", choices: [{ index: 0, message, finish_reason: finish }] } });
      const delta = message.tool_calls ? { ...message, tool_calls: message.tool_calls.map((item, index) => ({ index, ...item })) } : message;
      const chunks = [{ choices: [{ index: 0, delta, finish_reason: null }] }, { choices: [{ index: 0, delta: {}, finish_reason: finish }] }];
      return route.fulfill({ headers: { ...headers, "content-type": "text/event-stream" }, body: `${chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("")}data: [DONE]\n\n` });
    },
  };
}

async function openChat(browser, script) {
  const page = await browser.newPage();
  const model = scriptedModel(script);
  await page.route(ROUTER, model.handle);
  const toDesk = [];
  page.on("request", (request) => { if (request.url().includes(":8091")) toDesk.push(request.url()); });
  await page.goto(SITE);
  await page.getByPlaceholder("Paste your API key").fill("sk-test-not-a-key");
  await page.getByRole("button", { name: "Save and start" }).click();
  await page.locator("#assistant-status", { hasText: "connected" }).waitFor();
  return { page, model, toDesk };
}

const send = async (page, text) => {
  await page.locator("#ns-input").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
};

const CARD = "surname rule 1, given rule 1, patronymic absent 0, order same";

async function partnerAnswersAfterConsent(browser) {
  const { page, model, toDesk } = await openChat(browser, {
    name_guide: [call("website_read_comparison", {}), call("office_clerk", { request: `ssa, diploma, card: ${CARD}` }), say("Their staff are told to treat it as minor.")],
    office_clerk: [call("name_rule_desk", { request: `ssa: ${CARD}` }), say("Minor difference.")],
    rule_reader: [call("website_read_name_rule", { institution: "ssa", card: CARD }), say("Staff are told to treat it as minor. GN 00307.101")],
  });
  await send(page, "Will US Social Security accept my diploma?");
  const consent = page.locator("#ns-msgs .ns-consent");
  await consent.waitFor();
  assert.equal(toDesk.length, 0, "nothing reaches the desk before consent");
  assert.match(await consent.textContent(), /Name Rule Desk/);
  await consent.getByRole("button", { name: /^Allow/ }).click();
  await page.getByText("Their staff are told to treat it as minor.").waitFor();
  const desk = model.seen.filter(({ agent }) => agent === "rule_reader");
  assert.match(desk.at(-1).text, /raises no doubt/, "the desk's own rule came back through its bridge");
  for (const { agent, text } of model.seen) assert.doesNotMatch(text, /KHOJAEV|KHODZHAEV|Хоҷаев/i, `${agent} never sees the name`);
  await page.close();
}

async function nameIsStopped(browser) {
  const { page, toDesk } = await openChat(browser, {
    name_guide: [call("office_clerk", { request: "ask about the diploma" }), say("I could not ask.")],
    office_clerk: [call("name_rule_desk", { request: "ssa: is Khojaev the same as Khodzhaev?" }), say("It did not answer.")],
  });
  await send(page, "Ask them about Khojaev");
  await page.getByText("I could not ask.").waitFor();
  assert.match(await page.locator("#guard").textContent(), /Nothing was sent/);
  assert.equal(await page.locator("#ns-msgs .ns-consent").count(), 0);
  assert.equal(toDesk.length, 0, "the desk was never contacted");
  await page.close();
}

async function statementNeedsConfirmation(browser) {
  const { page } = await openChat(browser, {
    name_guide: [call("website_add_rule_to_statement", { office: "hmpo", documentId: "d2" }), say("It is on your statement.")],
  });
  await send(page, "Add the passport office rule for the diploma");
  await page.getByRole("dialog").getByRole("button", { name: "Ask and add" }).waitFor();
  assert.doesNotMatch(await page.locator("#paper").textContent(), /HM Passport Office/);
  await page.getByRole("button", { name: "Ask and add" }).click();
  await page.getByText("It is on your statement.").waitFor();
  assert.match(await page.locator("#paper").textContent(), /HM Passport Office, about the diploma/);
  await page.close();
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const scenario of [partnerAnswersAfterConsent, nameIsStopped, statementNeedsConfirmation]) {
    await scenario(browser);
    console.log(`ok ${scenario.name}`);
  }
} finally {
  await browser.close();
}
