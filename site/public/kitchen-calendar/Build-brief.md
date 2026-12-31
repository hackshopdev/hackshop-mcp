# Kitchen Calendar · iPad mini 4

> Can this old iPad show our family calendar? The model is A1538. Please make a tabletop stand.

**Keep iPadOS.** Before any update, confirm the last successful backup and make sure you can recover your account. Look up the [model number](https://support.apple.com/en-us/108043) on the back. A1538 is Wi-Fi. A1550 is Wi-Fi + Cellular. If yours differs, use a stand made for your model.

**Keep both links private.** The Mac reads one Google calendar. Anyone on the same network with the separate display link can read the agenda over unencrypted HTTP. Use trusted home Wi-Fi only. Never forward the port or put either link in a chat, command, screenshot or shared file.

## Try the display

1. Extract the [complete ZIP kit](https://www.hackshop.dev/kitchen-calendar/Kitchen-Calendar.zip) and open `Start Here.html` for installation and offline 3D. Keep `Calendar.html`, `display.py` and `requirements.txt` together.
2. Double-click `Calendar.html` for fictional events. Select “Move practice to 5 PM” to change practice from 16:30 to 17:00. Try “Long title”, “No events” and the language switch. No account, printer or live feed is needed.
3. For live data, make a separate Google calendar. Add one harmless event for tomorrow at 16:30 in the Mac’s time zone. In [Google Calendar settings](https://support.google.com/calendar/answer/37648?hl=en) choose Settings for my calendars → the new calendar → Integrate calendar → Secret address in iCal format. An iCloud calendar will not work.
4. Follow the kit’s Python 3.11+ setup. Run `python3 display.py --lan 192.168.1.8 --lang en` with your Mac’s private Wi-Fi IPv4 address in place of the example. Use `--lang ja` for Japanese. Paste the Google address only into the helper’s hidden Terminal prompt. Keep Terminal open and the Mac awake.
5. On the same Wi-Fi, open the full **display link** from Terminal in iPad Safari, including the final slash. Verify tomorrow’s event. Choose Share → Add to Home Screen → Add. In that same Google calendar, change the event from 16:30 to 17:00. Check the new time, a recent sync and no stale-data warning on the iPad.

The display uses the Mac’s clock for the next three events over seven days, including today. While open, it checks the Mac every minute. The helper checks Google at most once every five minutes. Google can take longer. If data is stale, verify it in Google Calendar. Control-C stops the helper. Restarting changes the link. To reuse it, keep the same IP and port, start with `--stable` each time and enter the same dedicated random passphrase of at least 16 characters when prompted.

## Optional stand

Skip printing if you have a sturdy stand. The English `Print/Kitchen-Calendar-Plans.pdf` names A1538. A1550 has the same [uncased dimensions](https://support.apple.com/en-us/112002). Print A4 landscape at actual size and check the 50 mm bar on sheet 2. `Print/Slot-test.stl` checks clearance only. Stop if tight. Print two copies of `Print/Kitchen-foot-print-twice.stl`. Stand them upright with short lips forward and centers 112 mm apart. Keep both hands on the iPad until stable on a dry, level surface away from heat, water and edges.

## Read-only request for an agent

> Use [Hackshop MCP](https://www.hackshop.dev/mcp) to read `hackshop://reverse-engineering/ipad-mini-4-browser-dashboard` or call `find_reverse_engineering_examples({"query":"A1538"})` with my model number. Summarize backup, recovery and safety warnings first. Check compatibility and give me the next manual check. Never request private links or credentials, change my devices, erase or flash anything, upload files or buy parts.

[Phil (@fhlcreative)](https://x.com/fhlcreative/status/2131134259947581730) inspired [Hackshop’s Safari clock and shortcuts](https://www.hackshop.dev/reverse-engineering/ipad-mini-4-browser-dashboard). Hackshop added the calendar, helper and stand. This [digital prototype](https://www.hackshop.dev/displays/kitchen-calendar) uses a concept film and simulated events. Physical fit and a live Google calendar in Safari on an iPad remain unverified. See `LICENSE` in the kit for the MIT terms.
