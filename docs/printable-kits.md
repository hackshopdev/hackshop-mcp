# Conjure Anything printable kits

`find_build_guides` returns eight printable kits made by [Conjure Anything](https://conjureanything.com/foundry). Hackshop links to them. The files live on the Conjure Anything site.

Maturity label: `digital-prototype`. Software has checked the geometry. No kit has been physically built, by Hackshop or by Conjure Anything.

| Kit | Electronics | Printed parts | Page |
| --- | --- | --- | --- |
| Kippo A03 desk companion | XIAO ESP32-S3, 1.54-inch OLED, FS90 servo | 7, including two test coupons | https://conjureanything.com/foundry/kippo-a03 |
| Desk CO2 gauge pod | XIAO ESP32-C3, SCD-41, 0.96-inch OLED | 3 | https://conjureanything.com/foundry/co2-pod |
| Four-key macro pad | XIAO ESP32-C3, four MX switches | 2 | https://conjureanything.com/foundry/macro-pad |
| MagSafe and AirPods dock | MagSafe charger | 3 | https://conjureanything.com/foundry/magsafe-dock |
| Headphone and controller clamp | None | 5 | https://conjureanything.com/foundry/headphone-clamp |
| Exponential phone horn | None | 3 | https://conjureanything.com/foundry/acoustic-horn |
| Camera and light arm | None | 9 | https://conjureanything.com/foundry/camera-arm |
| Cable comb and brick cradle | None | 2 | https://conjureanything.com/foundry/cable-comb |

## Files for each kit

All paths start with `https://conjureanything.com/foundry/<slug>/`.

| File | Contents |
| --- | --- |
| `<slug>-step.zip` | Assembly and one STEP file per printed part |
| `<slug>-stl.zip` | STL files in print orientation |
| `<slug>.glb` | Named parts in metres, Y up. Each node has `explode`, `step`, `kind` and `mass_g` in its extras |
| `<slug>-build-guide.pdf` | Drawings, print settings, steps and a parts list with links |
| `physics.json` | Input for the simulation, described below |
| `receipt.json` | Every check with its measured value, and a SHA-256 for each file above |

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

You can run the same tests at `https://conjureanything.com/foundry/<slug>/test`.

## For agents

- Say that a kit is a digital prototype and has not been built.
- Tell the person to print a small test piece and measure bought parts first. Sizes marked `estimate` in the parts list were not published by the maker.
- The macro pad and CO2 pod do not include firmware. Use `find_firmware_playbooks` or write it with the person.
- Prices carry the date they were read. Check them again before anyone buys.
