# One of Me

Shows why one Cyrillic name is spelled differently on a passport, a diploma and a ticket, letter by letter, and asks
offices on other sites whether they accept the difference.

![The name Хоҷаев Ҷамшед with four documents lined up under it](docs/images/comparison.png)

Хоҷаев can be Khodzhaev, Khojaev or Khodjaev, and each spelling can be traced to a published table. A clerk sees three different
people. One of Me lines the spellings up under the original letters, names the rule behind each one, and marks the letter
that no rule explains, because that one is a real typing mistake.

Entry for the Open Agentic Web Challenge. Live at https://one-of-me.pythonhack000.workers.dev, with its two partner
sites at https://name-rule-desk.pythonhack000.workers.dev and https://anzob-air.pythonhack000.workers.dev.

## How it works

- **Plain code compares the names.** `js/compare.js` aligns a Latin spelling with the Cyrillic one and looks up each
  group in seven published tables (`js/spelling-rules.js`), each with its source. No model decides whether two names match.
- **Three agents explain and ask.** `name_guide` talks to the visitor, `letter_reader` explains single letters,
  `office_clerk` asks other sites. The network is `one_of_me.hocon`.
- **Offices are separate sites.** The Name Rule Desk quotes pages of the US Social Security Administration and HM
  Passport Office. Anzob Air is an invented airline with an invented policy. Both publish their own network and bridge.
- **Other sites get a line without the name.** It looks like `surname rule 1, given rule 1, patronymic absent 0, order same`.
  If the assistant writes any part of the name into a request, the page stops it before the consent card (`site.js`).
- **The buttons work without an AI key.** Asking an office and printing the statement use the partner's bridge directly.

## Run it

Needs Node 22 or later, and Chrome for the last two commands.

```shell
npm install
npm start              # builds and serves the three sites on ports 8080, 8091 and 8083
npm test               # spelling engine and office rules
npm run e2e            # agents, consent and the name check, with a scripted model
npm run conformance    # the challenge's own Stage 1 check
```

Open http://127.0.0.1:8080/. The three sites use three host names so the browser treats them as separate origins. To chat,
add a provider key under "AI model settings". On a local address the runtime keeps saved keys in a cookie, so use a key
with a low limit and delete the setup afterwards.

`npm run deploy` publishes the three sites as Cloudflare Workers at the addresses in `origins.json`.

## Use it from another site

Other Agentic Web sites can call the network `one_of_me`. Its bridge shares two reads with any origin: `explain_letter`
and `explain_spellings`. To answer name questions on your own site, copy `js/difference-card.js` and register one action,
as `sites/anzob-air` does in three short files.

## What leaves the page

Names stay in the tab and are not stored. A partner site gets the line shown above, after the visitor agrees. Chat messages
go to the AI provider the visitor picks, so a name typed into the chat goes there too. The comparison the assistant reads
contains the letters that differ, and no full name.

## Limits

- Russian and Tajik letters only. Uzbek, Kyrgyz, Kazakh and Ukrainian names need their own tables.
- I found no published rule for Tajik passports. ICAO's table has no row for ҳ қ ҷ ӯ ӣ, so the page first writes those
  letters as Russian-language papers do, and says so each time.
- The office quotes were read on 20 December 2026 and do not update themselves.
- The statement explains a spelling. It is not a legal document and does not prove identity.

## Credits

`vendor/agentic-web` is the runtime, build and conformance check from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), unchanged, Apache 2.0 (commit in
`vendor/agentic-web/COMMIT`). Golos Text and Piazzolla are under the SIL Open Font License. The rest is MIT.
