# Reading the Hackshop directory funnel

Use the Hackshop project and production host. Compare English and Japanese separately. Exclude staff, tagged QA, known scanners and browsers with disabled collection. Missing telemetry is unknown.

| Question | What to count |
|---|---|
| Did visitors see the wall? | Unique eligible sessions with `directory_grid_viewed`. Its count field is the result count. |
| Which cards were visible? | `directory_card_viewed` once per device per mounted directory. A card link must stay at least 50% in the viewport for one continuous second in a foreground tab. The observer stops during a dialog, free-text search or private list. Use the 1-based position to compare similar placements. |
| What did readers open? | Split `directory_device_opened` by entry. A card is a tile press. Link is a valid incoming fragment, history is a restored directory dialog, browse is next or previous, comparison is a table choice and related is a suggestion on a device page. |
| Did the viewer work? | Separate `directory_inspection_started`, `model_rendered` and `model_interacted`. A rendered canvas has been drawn and visible. Automatic spin does not count as an interaction. |
| Did the drawing help? | Split `board_drawing_opened` by button or link. Track `board_drawing_export_prepared` and `board_drawing_export_failed` by format. A prepared file alone cannot prove a successful download. |
| Did anyone try a project? | For devices with build support, look for `build_checklist_started` after a public directory visit. Look for `saved_build_opened` in a later session by the same consented visitor. A single reopen or an edit age alone cannot establish a return visit. |

For a card-open rate, use unique session and public device pairs. Require a matching impression before a card open in the same session. Keep quick taps before one second separate, and report all card opens as a second count. Avoid dividing clicks from direct links by grid impressions.

Shared devices, gadget lists and drawings use the fixed campaigns `devices`, `gadgets` and `models`. The bilingual X drafts use `inside_hackshop`. Compare the drawing's catalog ID and locale on the opening event. No arbitrary campaign content, search strings, private choices, inventory, project identifiers or raw fragment values belong in events. Use browser sessions and aggregate source tags to study handoffs. A copied prompt cannot be tied to a particular MCP call.

Before drawing conclusions, verify the production project has received the events and compare like-for-like date windows. Use tagged QA for UI checks. A successful QA interaction should contribute no marketing event.
