# Digital prototype workbench

Hackshop hosts four local interactive previews of previously published Conjure Anything prototypes. The original printable source files, receipts and PDFs are unavailable. No kit has been physically built or tested. The workbench has local 3D models, parts estimates, assembly steps and wiring where applicable.

| Prototype | Local preview |
| --- | --- |
| kippo-a03 | https://www.hackshop.dev/workbench/kippo-a03 |
| magsafe-dock | https://www.hackshop.dev/workbench/magsafe-dock |
| macro-pad | https://www.hackshop.dev/workbench/macro-pad |
| co2-pod | https://www.hackshop.dev/workbench/co2-pod |

The headphone clamp, acoustic horn, camera arm and cable comb are no longer included in the guide search because they have no available local preview or downloadable source. For available printable projects, start at [Hackshop build guides](https://www.hackshop.dev/guides).

## Historical methods (not current downloads)

## What the receipt proves

`receipt.json` has `pass: true` only when all ten checks pass: closed solids, bed size, 1.6 mm walls, unsupported overhangs, zero overlap between parts, measured clearances, insert bosses, thread engagement, clear motion and tipping angle.

It does not cover strength, heat, wiring, firmware or print shrinkage.

## From CAD to physics

`physics.json` carries one kit from CAD into a rigid-body simulator without retyping a number.

| Field | Meaning |
| --- | --- |
| `body.mass_kg`, `com`, `inertia`, `inertia_frame` | Mass properties in SI units, Y up. Printed parts assume 1.2 mm of skin and 20 % infill |
| `body.meshes` | Real printed surfaces, so pockets stay open. Used against loose items |
| `body.hulls` | Convex shapes for feet and bought parts |
| `payloads` | Phone, charger, camera and so on. `bolted` ones move with the kit. `magnet` gives a hold force in newtons |
| `support` | Footprint polygon on the desk |
| `analytic_tip_deg` | Tipping angle calculated in CAD, by direction |

Two lessons that apply to any simulator:

1. Contact a flat desk through points at the corners of the footprint. A many-sided face or a triangle mesh tipped at the wrong angle in Rapier. Points brought every kit within 1.5 degrees of the CAD figure.
2. Compare the simulator with a calculated answer before trusting it. A 100 mm cube must tip at 45 degrees.

The former hosted simulator and downloadable receipts are no longer available. These notes document the historical methodology, not newly verified results.

## For agents

- Say that a kit is a digital prototype and has not been built.
- Tell the person to print a small test piece and measure bought parts first. Sizes marked `estimate` in the parts list were not published by the maker.
- Kippo, the macro pad and the CO2 pod do not include firmware. Use `find_firmware_playbooks` or write it with the person.
- Prices carry the date they were read. Check them again before anyone buys.
