# Hackshop kit format (hackshop-kit/1)

A kit is one Markdown file, `kit.md`, that lets someone else build what you built: what it does, every part with a price and a link, the accounts it needs, how the parts connect, and the steps in order. It starts with a YAML header between `---` lines, then a Markdown body.

## Header

```yaml
---
format: hackshop-kit/1
title: Homework and soldering desk helper          # 4-80 characters
summary: A projector and an overhead camera turn any desk into a tutor that points at the page.   # 20-240 characters, one sentence
category: desk            # home | desk | kitchen | garden | wearable | workshop | other
difficulty: intermediate  # beginner | intermediate | advanced
build_time: 1 weekend     # free text, max 40 characters
status: running           # running (in daily use) | prototype (works, rough edges) | idea (not built yet)
made_by: A Hackshop builder   # display name, optional, max 40 characters; never a full real name unless the maker asks
cost_usd: { min: 320, max: 900 }   # whole kit, one-time, USD
source_url: https://github.com/you/project   # optional, public code or docs only
parts:                     # 1-40 items, everything physical you buy
  - id: projector          # short slug, unique in this kit: a-z, 0-9, -
    name: Mini projector, native 1080p, short throw
    qty: 1
    price_usd: 250         # each, approximate; omit if unknown
    url: https://example.com/product   # optional, official store first
    role: Shines answers and marks down onto the desk
    optional: false        # optional, default false
accounts:                  # 0-20 accounts, services or subscriptions
  - name: Anthropic API
    cost: Pay as you go     # free text, max 60 characters
    purpose: Reads the photo of the page and writes the answer
    url: https://platform.claude.com   # optional
software:                  # 0-20 apps, firmware, libraries, repos
  - name: Google Chrome (kiosk mode)
    url: https://www.google.com/chrome/
connections:               # 0-40 links between parts, drawn as the kit's diagram
  - from: webcam           # a part id, or a short name for something outside the kit (wifi, cloud, phone)
    to: computer
    via: USB-C
---
```

## Body

These `##` sections, in this order. The first four are required.

1. `## What it does`: 2-5 sentences a non-engineer understands. Who uses it, where, what they get.
2. `## How it works`: how the parts and services work together, and what data leaves the house.
3. `## Steps`: a numbered list in build order. Each step starts with a **bold short name**, says exactly what to do, and ends with a line `Check: …` that says how to know it worked.
4. `## Safety and privacy`: hot, sharp or mains-powered parts, kids, cameras and microphones, what is sent to which service.
5. `## Wiring` (optional): pin-by-pin connections in a table when there is soldering or jumper wiring.
6. `## Build brief for your coding agent` (optional): when the project needs custom software that isn't published, the spec a coding agent needs to write it: inputs, outputs, endpoints, schedules, prompts, limits.
7. `## Tips` and `## Troubleshooting` (optional).

## Rules

- No secrets: no API keys, tokens, passwords, webhook URLs, private calendar links.
- No personal details: no names of people, kids or pets, no email or street addresses, no IP addresses, no house-specific device names. Describe people by role ("a parent", "the kids").
- Replace anything specific to your home (timezone, device names, room names, calendar IDs) with what a new builder chooses.
- Prices in USD, checked recently; mark a guess with "~" in the role text.
- Be honest: if a step or part is untested, say so in that step.
- Plain Markdown only in the body: no HTML, no images, no scripts.
