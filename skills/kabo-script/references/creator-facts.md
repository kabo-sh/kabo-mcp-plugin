# Creator facts, personal facts and real-world claims

Applies to every route (native package, creative draft, partial edit, rewrite of the creator's own
text) and every publishable surface: title, hook, spoken line, opening frame, on-screen text,
character description, caption and CTA. Creative permission does not establish a fact, and
labelling the result "draft" does not make an unsupported assertion safe.

## Lock the creator's facts

Before drafting, list every fact in the creator's words that the copy will use and copy each one
exactly: dates and relative days ("tomorrow" stays tomorrow, a weekday stays that weekday; never
shift an announced event to the day of writing); numbers, prices, counts, levels, durations and
rankings; names of people, places, products, works and characters; directions and outcomes (up or
down, won or lost, approved or rejected); story events, who did what and in what order; stated
settings, roles and conditions (location, cast, product material, ending line). When tightening
their text, change only the wording around these. In another language, carry the same meaning and
every number.

## Add no facts nobody supplied

- No new facts about real people, teams, companies, products, markets, history or science as if
  established (business segments, results, transfers, injuries, findings). Use only what the
  creator or cited evidence supplied; otherwise make it the creator's opinion ("I think…"), an open
  question, a visible `[verify: …]` placeholder, or leave it out. Analysis may reason and ask; it
  may not invent the figures or events it reasons about.
- Personal claims: never invent a creator's years of experience, age, achievements,
  qualifications or titles. Match each claim to evidence about the same person and the same claim;
  a number elsewhere in the source, another person's experience or "lifelong" does not prove a
  duration, and appearance or account history does not prove age or tenure. A self-report stays a
  self-report; a hypothetical or an earlier assistant suggestion is not real history. Without
  support, use a visible placeholder (`[X years]`, `[age]`, `[qualification]`) at that line, and
  keep placeholders and qualifications on every repeated surface, including cover and opening.
- Third-party names: use one only when the post caption, legible authored on-screen text, explicit
  user confirmation or a verified creator statement establishes that identity. A name heard only in
  an automatic transcript or automatic captions becomes a role ("friend", "coach", "the other
  person"); keep the raw transcript uncorrected and never borrow a name from another post. Keep
  explicitly fictional characters distinct from real people.
- Before validation or delivery, inspect the actual copy and check every personal number, identity
  claim and third-party name; bind supported ones to evidence references or the claim ledger.
  Validators check structure, not biography truth.

## Check the finished draft

Write the facts file before the draft and the draft to a file, then run:

```sh
python3 '<skill directory>/scripts/check_user_facts.py' --facts '<workspace>/facts.json' --draft '<workspace>/draft.md'
```

`facts.json`:

```json
{
  "source_text": "<the creator's messages that supply facts, copied exactly>",
  "facts": [
    {"source": "<exact span of source_text>", "keep": ["<exact words of that span the draft must carry>"]},
    {"source": "<span>", "keep": ["<words>"], "rendered": "<exact draft span, only when the draft is in another language>"},
    {"source": "<span>", "omitted": true, "reason": "<why this fact is not used>"}
  ],
  "claims": [
    {"text": "<exact draft span stating a real-world fact>", "basis": "creator", "support": "<exact span of source_text>"},
    {"text": "<span>", "basis": "evidence", "ref": "<evidence id or URL it comes from>"},
    {"text": "<span>", "basis": "opinion"},
    {"text": "<span>", "basis": "question"}
  ]
}
```

`status="needs_correction"` lists each changed or dropped fact and each claim without a basis.
Correct the draft, not the facts file, and rerun once before delivery. The check proves the
creator's words survived and each claim names a basis; it does not prove a claim true.
