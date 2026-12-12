# Kitchen Calendar

> Can this old iPad show our family calendar? The model is A1538. Please make a tabletop stand.

## What I found

I checked the number using Hackshop’s find_reverse_engineering_examples tool. A1538 matches the Wi-Fi iPad mini 4. The [published project](https://www.hackshop.dev/reverse-engineering/ipad-mini-4-browser-dashboard) has a Safari dashboard with a clock and shortcuts. The calendar, Mac helper, drawings and feet below are my additions to that starting point.

## Build plan

1. **Back up the iPad.** Check the backup time. A factory reset is optional and erases local content. Keep iPadOS.
2. **Connect one calendar.** On a Mac, use display.py with a dedicated Google Calendar. Keep the Mac awake. Leave the private iCal address on the Mac. On the same trusted Wi-Fi, open the separate display link in Safari and choose Share → Add to Home Screen. The page is Calendar.html.
3. **Print the stand.** Use Print/Kitchen-Calendar-Plans.pdf, A4 landscape at actual size. The bar on sheet 2 should measure 50 mm. Try Print/Slot-test.stl first, then print two of Print/Kitchen-foot-print-twice.stl. Space the feet 112 mm apart at their centers. Verify both lips and stability before letting go.
4. **Check the display.** Move one test event. The Mac checks every five minutes while the page is open. The calendar provider can take longer. The offline demo uses fictional events.

Open Start Here.html for installation, privacy and print details. The combined build is a concept. It still needs a physical fit test and live feed verification.

## Handoff from Hackshop

Resource used by the agent

hackshop://reverse-engineering/ipad-mini-4-browser-dashboard

Use the Hackshop MCP server (https://www.hackshop.dev/mcp) to inspect reverse-engineering record "ipad-mini-4-browser-dashboard" (resource hackshop://reverse-engineering/ipad-mini-4-browser-dashboard or tool find_reverse_engineering_examples) or read https://www.hackshop.dev/reverse-engineering/ipad-mini-4-browser-dashboard. Exact documented targets: A1538 (Wi-Fi), A1550 (Wi-Fi + Cellular). Help me verify whether my exact Apple iPad mini 4 (2015) hardware matches, summarize every backup, recovery, and safety warning first, and do not run any destructive flashing commands or buy anything without my explicit confirmation.
