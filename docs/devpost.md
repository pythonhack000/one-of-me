# Devpost text

**Name:** One of Me

**Tagline:** Why your name is spelled four ways on four documents, and who will accept it.

## What it does

Tajik and Russian names are written in Cyrillic, and every passport, diploma and ticket turns them into Latin letters by a
different rule. Хоҷаев becomes Khodzhaev, Khojaev or Khodjaev. Each can be traced to a published table, and a clerk sees three people.

You type the name and what each document says. One of Me lines the spellings up under the original letters and names the
published rule behind each one: ICAO for passports, a 1997 Russian order, the French system from Soviet passports, the
British and American tables. A letter that no rule explains is marked as a typing mistake, because that one needs a
correction.

Then you ask an office. The Name Rule Desk, a second site, quotes what US Social Security and HM Passport Office publish
about name differences. A third site, the invented airline Anzob Air, answers from its own policy. The answer can go on a
one-page statement to print, sign and hand over.

## How the agents work

Three agents run in the browser: one talks to you, one explains letters, one asks other sites. The partner sites publish
their own networks, and each answer comes from the partner's own rule action, through its bridge, after a consent card.

Models are bad at comparing strings and good at sounding sure, so plain code does the comparing. It also guards the name.
The assistant never receives it from the page, and if a name does end up in a request to another site, the page stops the
request before the consent card. What an office receives is a line such as "surname rule 1, given rule 1".

## How it follows the Open Agentic Web spec

The network is written in `one_of_me.hocon`, built to `one_of_me.network.json` and listed in `agent-manifest.json` and
`/.well-known/oneofme.json`. It runs in the browser on the reference runtime, vendored unchanged, with the visitor's own key;
Otari is the default router. Partner calls go through each site's action bridge in a hidden iframe, and a consent card opens
before the page contacts another origin. `add_rule_to_statement` is marked irreversible, so the page asks before it runs.
The conformance script (`check_site.mjs`) returns PASS for Stage 1 against the live site.

## What was hard

The ICAO table, which passports use, has no row for ҳ, қ, ҷ, ӯ or ӣ. I looked for an official Tajik passport rule and did not
find one. The page says this openly and shows the extra step it takes: the letter is first written the Russian way.

## For other builders

The bridge shares the comparison with any site. An office that wants to answer name questions copies one small file and
registers one action. Anzob Air does it in three short files.

## What is missing

Uzbek, Kyrgyz, Kazakh and Ukrainian names need their own tables. Two real offices are a start, and adding one means reading
its rules and quoting them.

**Built with:** JavaScript, HTML, CSS, Neuro SAN network files, the Agentic Web runtime, Cloudflare Workers, Playwright

**Otari:** used as the default router in the manifest. Account email and feedback line: to be filled in after a real run.
