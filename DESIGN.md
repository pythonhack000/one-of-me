# Design

**Who and when.** Someone at a counter or a check-in page has just been told that the name on one paper
does not match the name on another. They have a phone, both papers, and a clerk waiting.
First thing on screen: their name, letter by letter, with every document lined up under it.

**The average this avoids.** For "identity document name checker" the generic answer is blue #1E40AF on
#EFF6FF, a hero, solutions by industry, client logos and Contact Sales.

**Direction: an interlinear reading.** Linguists print a foreign text with each word's parts lined up
underneath. Here the original letters run across the top and each document is a row below them. There is
no hero: the working table with an invented example is the top of the page.

- Colour: security-paper green `#E4EDE7`, ink `#15271F`, and one accent, stamp magenta `#AD1457`.
  Magenta means one thing: a letter that differs. A letter that no rule explains is filled solid.
  Buttons are ink, so the accent never competes with the finding.
- Type: the name itself is in Piazzolla, paperwork and interface text in Golos Text, a face drawn for Russian
  public services. Both have Ғ Қ Ҳ Ҷ Ӣ Ӯ; Sofia Sans was dropped because it has only Ӣ and Ӯ.
- Shape: 3px corners on controls, square paper. Rows are separated by space and a tint, not by boxes.
- Motion: one moment. On load the letters of each document slide from their printed spacing into the columns
  (520 ms). Routine feedback is 120 ms. Reduced motion shows the final state.
- Phone: no sideways scrolling. The original letter sits on top of each Latin group and the row wraps.

**Risks to watch.** A card grid for the three desks, uppercase eyebrow labels, hairline "newspaper" rules,
and the runtime chat looking pasted in.

**Sources of components.** The interlinear table has no equivalent in 21st or Skiper, so it is hand-built.
The chat, its settings and consent card come from the Agentic Web runtime, restyled through its variables.

The two partner sites share Golos Text and nothing else: the rule desk is a white reading page, the airline a
deep-teal timetable.
