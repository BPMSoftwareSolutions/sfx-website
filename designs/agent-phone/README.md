# Ace replies with UI (design)

Ace is the agent on the phone. It already texts, joins group threads and makes calls. In this design it also answers with UI that people can use right in the conversation: the sheet itself instead of "it's in your inbox", an invoice checked line by line, an approval that updates in place, a poll, a calendar invite, a route.

This is a design. It never ships.

## The scenes

Each scene is a slide in the style of the product's own: a headline beside the phone.

| # | Scene | Channel | What Ace sends |
|---|---|---|---|
| 1 | It answers with the sheet itself | Messages, group | The Q3 renewals sheet (sort it, open every row), then ARR by owner as a chart, read from that sheet |
| 2 | It checks the invoice in the vendor thread | WhatsApp | The invoice PDF checked against the quote (one line changed, +€200), an approval that moves from Asked to Seen to Approved, then the balance to pay |
| 3 | It keeps the terms on screen as it talks | Phone call | The call's terms, filled in as they are said; after the call, the next steps, ready to share |
| 4 | It lets the group decide in the thread | Messages, group | A poll with each voter's face, then the booked dinner, dated by the poll's winner |
| 5 | It shows you the way, not just the time | Messages, one to one | A map with the route, when to leave, the closure it avoids; share the ETA or set a reminder |
| 6 | Where is my checked bag? | Messages, one to one | A passenger’s claim card follows tag 417 from its first confirmed read to a missed connection and a transfer receipt. Loading and the pickup belt stay pending. |

Each reply also has a plain-text version. **As text** (review page) and **Text only** (prototype) show the same conversation with each reply sent as that text. A call has no text-only version.

## Run it

Node alone, from the repository root:

```
node designs/agent-phone/scripts/serve.mjs [--port 4197]
```

- Review page: `http://127.0.0.1:4197/designs/agent-phone/`
- Prototype: `http://127.0.0.1:4197/designs/agent-phone/prototype.html`

It serves on 127.0.0.1 only, GET only, with the design's own data (no sign-in, no estate). Ctrl+C stops it.

The prototype plays a scene. When it's your turn, the control you need pulses and the bar at the bottom says what to do; tap it. If you don't, Play taps it after a few seconds. The other controls in a reply work too (sort, open the sheet, tap a bar, show the matching lines, mute, set a reminder).

Its address takes:

- `scene=renewals|vendor|call|dinner|route|baggage`
- `text=1`: text only
- `at=<beat id>`: start from there (each scene's `review` beat is one)
- `play=0`: start paused
- `theme=light|dark`

Keys: Space plays or pauses, ← → change scene, R restarts, T switches text only.

## Check it

In under a second, with no browser:

```
node designs/agent-phone/scripts/check.mjs
```

It holds every data file to its contract, every reference in the scenes, the arithmetic (a call's lines run forward, every term gets settled, a poll has one winner whatever you vote, a route leaves in time), every fact a message quotes, every glyph and word, and that every colour comes from the data.

Look at it as a person does (headless Chrome, real mouse taps, throwaway screenshots):

```
node designs/agent-phone/scripts/look.mjs <out-dir> [--only review,kinds,scenes,walk,text,phone] [--theme light|dark|both]
```

`CHROME` names the browser (Google Chrome in /Applications by default on a Mac).

## How it's made

The scenes are data. The renderers draw only what the data says.

- `data/scenes/<id>.json`: a scene's beats: messages, replies, later updates to a reply, votes, lines of a call, and your turns. Every reply has a `kind`, its own data and its plain-text `fallback`.
- `data/kinds.json`: the kinds of reply (sheet, chart, file, invoice check, approval, payment, live terms, next steps, poll, event, route, status card), with their words, states and marks.
- `data/channels.json`: Messages, WhatsApp and a call: each one's look, how it frames a reply (a card, a bubble with reply buttons, a panel) and its colours in light and dark.
- `data/look.json`: the device, the page, tone and map colours, Ace's orb, and the prototype's timing.
- `data/people.json`, `data/glyphs.json`, `data/story.json`: who's who, every icon, and the pages' words.
- `contracts/*.draft.schema.json`: a draft contract for each. Each kind of reply has its own shape in `scene.draft.schema.json`.
- `js/facts.js`: every number, computed from the data: totals, the change, the balance, a poll's count, a route's times. A message names a fact as `{check.delta}` or `{q3.count:!lost}`, so the words and the UI always agree. The check uses the same code.

Replies refer to each other rather than copying: the chart reads the sheet, the approval reads the invoice line, the payment reads the balance, and the event reads the poll's winner.

## Handset artwork for films

The exporter draws the same handset as the prototype at the named beats and keeps its transparent background. The Delayed Bag uses the four resulting images as scene artwork. Its scan events choose which one the passenger sees.

```sh
node designs/agent-phone/scripts/handset.mjs baggage /tmp/baggage-handset waiting located delayed transfer
```

## Where it came from

The owner's three slides on 2026-11-27: Ace added to a group message (Q3 renewals with Maya), brought into a WhatsApp vendor thread (Harbor Hall Catering), and asked to make a call (Harbor Hall, live transcript). The scenes keep those people, places, words and layouts; Ace's replies are now UI as well as text.
