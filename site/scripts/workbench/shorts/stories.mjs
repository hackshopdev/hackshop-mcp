// Each shot names a real workbench connection or animates the kit scrubber.
// Camera tuples are yaw, pitch and distance multiplier at the start and end.
export const fps = 30;
export const starts = [0, 3, 7, 11, 15, 19];
export const seconds = 22;
export const retail = {
  name: "CSX Keys HCY-K004 P4, wired four-key pad",
  url: "https://csxkeys.com/products/hcy-k004-p4",
  checked: "2026-12-23", usd: 23.99,
};

function shot(title, detail, value, camera, apart = [0, 0], wire = null) {
  return { title, detail, value, camera, apart, wire };
}
const trace = (title, detail, wire, camera) => shot(title, detail, "", camera, [0, 0], wire);
const end = (title, detail, pitch = 21) => shot(title, detail, "hackshop.dev/workbench", [-36, pitch + 7, 1.02, -12, pitch, .93], [.24, 0]);

export const stories = [
  {
    id: "01-kippo-focus", slug: "kippo-a03", color: "bone", accent: "#ff893c",
    title: "A focus timer that looks back", shots: [
      shot("This timer|looks back.", "Meet Kippo, a desk robot with OLED eyes.", "25 MIN  /  FOCUS TIMER", [-32, 12, .84, -6, 19, .95]),
      shot("Tap the lid.|Start the clock.", "Copper foil sits just under the lid.", "TOUCH SENSOR  /  STEP 08", [-8, 23, .97, 38, 30, 1], [0, .86]),
      trace("Follow|the touch.", "A thin lead runs down to the controller.", "touch", [28, 17, .94, -30, 24, .97]),
      trace("One pin|turns the head.", "D1 carries the servo control signal.", "servo-signal", [-32, 42, .83, 8, 60, .79]),
      shot("Time for|a break.", "A single servo swivels the display.", "MOTION STUDY  /  ±25°", [35, 16, 1, -24, 13, .92], [1, 0]),
      end("Try the|teardown.", "Rotate Kippo and tap a part.", 14),
    ],
  },
  {
    id: "02-macro-pad-math", slug: "macro-pad", color: "bone", accent: "#f6c94d",
    title: "Four keys. Is DIY cheaper?", retail, shots: [
      shot("Four keys.|Build or buy?", "A Bluetooth concept versus a wired pad.", "DIY  /  RETAIL", [-46, 55, .91, -12, 34, .96], [0, .31]),
      shot("The parts|you use.", "One board, four switches, a share of each pack.", "{used}  /  EST. MATERIALS", [-15, 35, .96, 40, 26, .97], [.31, 1]),
      shot("The cart|is bigger.", "Full packs and a fresh $28 spool add up.", "{checkout}  /  BEFORE TAX + SHIPPING", [40, 29, 1, 70, 46, .94], [1, .33]),
      shot("A wired pad|off the shelf?", "CSX Keys sells a four-key USB model.", "$" + retail.usd + "  /  CSX HCY-K004 P4", [-36, 55, .93, 10, 70, .87]),
      shot("Check your|parts drawer.", "Tick off the spool if you already own it.", "{noSpool}  /  CART WITHOUT PLA", [16, 33, .95, -32, 24, .95], [.83, 0]),
      end("Price your|own build.", "Try the Print and cost tab.", 38),
    ],
  },
  {
    id: "03-co2-sensor", slug: "co2-pod", color: "forest", accent: "#76e5b3",
    title: "What actually measures CO₂?", shots: [
      shot("What reads|the CO₂?", "The OLED only shows the number.", "DISPLAY  /  SAMPLE READING", [-7, 10, .78, -35, 18, .92]),
      shot("Look behind|the screen.", "The sensor sits toward the vented back.", "06 STEPS  /  EXPLODED VIEW", [-35, 19, .99, -117, 28, .97], [0, .97]),
      shot("Sound measures|the gas.", "The SCD-41 uses a photoacoustic sensor.", "SCD-41  /  CO₂", [-118, 30, .98, -155, 14, .85], [.97, .65]),
      trace("One bus.|Two devices.", "Sensor and display share an I²C data line.", "qt-sda", [144, 23, .86, 104, 54, .87]),
      shot("Give it|some air.", "Check the reading outdoors after assembly.", "CONCEPT  /  ACCURACY UNTESTED", [98, 21, .97, 12, 13, .93], [.69, 0]),
      end("Peek inside|the pod.", "Inspect the sensor and the vent slots.", 15),
    ],
  },
  {
    id: "04-dock-cable", slug: "magsafe-dock", color: "bone", accent: "#ff9053",
    title: "Where does a metre of charging cable go?", shots: [
      shot("Hide a metre|of cable.", "The trick is inside the dock.", "1 M LEAD  /  18° TILT", [35, 25, .89, -20, 13, .98]),
      shot("Lift off|the cover.", "The space under the phone is hollow.", "BASE  /  CABLE STORAGE", [-20, 14, .97, -71, 16, .95], [0, .94]),
      trace("Follow|the groove.", "The puck lead drops through the deck.", "phone-lead", [-65, 16, .97, -12, 34, .92]),
      trace("Two loops|underneath.", "Wind the slack around the inside of the base.", "phone-lead", [-11, 62, .94, 25, 81, .9]),
      shot("Out the|rear notch.", "Check for pinches before closing the cover.", "CABLE CHECK  /  STEP 05", [154, 18, .98, 88, 22, .93], [.75, 0]),
      end("Trace both|cables.", "Switch to Wiring and pick a lead.", 20),
    ],
  },
  {
    id: "05-weekend-speaker", slug: "voice-assistant", color: "bone", accent: "#ff8c43",
    title: "One weekend, one printed part", shots: [
      shot("One weekend.|One print.", "Plan a desktop voice assistant.", "2 MICS  /  1 SPEAKER", [-42, 32, .92, -9, 20, .9]),
      shot("Print just|the base.", "Lay it flat with four walls and no supports.", "{grams} PLA  /  ~{time} PRINT", [-12, 20, .98, 30, 13, .98], [0, 1]),
      shot("Build up|the case.", "The round opening faces the speaker.", "ACRYLIC  /  4 Ω  5 W", [32, 15, .98, -30, 29, .97], [1, .43]),
      trace("USB off.|Speaker in.", "The keyed plug fits the SPK socket one way.", "speaker-pos", [-58, 24, .86, -16, 40, .83]),
      trace("Snap on|the antenna.", "Keep it clear of metal studs and screws.", "antenna", [-24, 59, .86, 23, 74, .8]),
      end("Get the|print file.", "Open the voice assistant for the plinth STL.", 24),
    ],
  },
  {
    id: "06-macro-boot", slug: "macro-pad", color: "signal", accent: "#79bbff",
    title: "The key that can stop a boot", shots: [
      shot("One key can|stop startup.", "What happens if you hold key one at power-up?", "XIAO ESP32C3  /  BOOT CHECK", [7, 72, .9, -36, 34, .92], [0, .39]),
      trace("Key one|lands on D0.", "That pad also sets a startup condition.", "key-1", [-46, 51, .89, -11, 77, .89]),
      trace("One input|per switch.", "Keys two to four use D1, D2 and D3.", "key-4", [34, 76, .86, -22, 54, .84]),
      trace("One shared|ground.", "The return runs from switch to switch.", "gnd-3", [15, 40, .91, 57, 63, .84]),
      shot("Hands off|when plugging in.", "Let the board boot before pressing key one.", "USB-C POWER  /  BLUETOOTH KEYS", [40, 34, 1, -35, 43, .9], [.98, 0]),
      end("Find every|GPIO.", "Pick a switch to follow its wire.", 47),
    ],
  },
  {
    id: "07-kippo-servo", slug: "kippo-a03", color: "signal", accent: "#78c3ff",
    title: "Three wires to move a robot head", shots: [
      shot("Three wires.|One moving head.", "The servo hides under the display.", "KIPPO A03  /  SERVO", [22, 12, .9, -36, 22, .99], [0, .64]),
      trace("Red takes|five volts.", "Keep servo power off the XIAO’s 3V3 pin.", "servo-pos", [28, 50, .87, -28, 31, .84]),
      trace("Ground goes|back here.", "The servo and controller share a return.", "servo-neg", [-30, 38, .84, -77, 62, .89]),
      trace("Orange gives|the orders.", "A 3.3 V signal tells the servo where to turn.", "servo-signal", [-68, 47, .86, -22, 63, .8]),
      shot("Lock on|the horn.", "The horn couples the servo to the head.", "MECHANICAL LINK  /  STEP 06", [-68, 23, .97, -7, 14, .93], [.91, 0]),
      end("Inspect all|15 leads.", "Select a wire to isolate its path.", 13),
    ],
  },
  {
    id: "08-co2-bus", slug: "co2-pod", color: "signal", accent: "#69e7dd",
    title: "Two devices sharing two signal pins", shots: [
      shot("Two devices.|Two signal pins.", "A tiny display and a CO₂ sensor share a bus.", "I²C  /  XIAO ESP32C3", [5, 10, .91, 76, 23, .98], [0, .76]),
      trace("Data starts|at D4.", "Follow SDA from the XIAO to the display.", "bus-sda", [-74, 34, .93, -25, 50, .94]),
      trace("Clock pulses|on D5.", "SCL keeps both devices in time.", "bus-scl", [-22, 51, .9, 19, 26, .9]),
      trace("Pass the|data along.", "A second socket links the OLED to the sensor.", "qt-sda", [96, 32, .84, 154, 44, .9]),
      trace("Check the|power rail.", "This design runs the bus at 3.3 volts.", "bus-vcc", [-129, 24, .9, -74, 36, .89]),
      end("Try the|pin tracer.", "Pick a pad to reveal its connections.", 18),
    ],
  },
  {
    id: "09-dock-fit", slug: "magsafe-dock", color: "forest", accent: "#a4dfa1",
    title: "Measure the puck before printing the dock", shots: [
      shot("Before a|four-hour print…", "Check the one part the CAD can’t guarantee.", "{grams} PLA  /  ~{time} PRINT", [-17, 12, .92, -47, 31, .95]),
      shot("Measure|your puck.", "Its diameter and thickness set the recess.", "FIT CHECK  /  TWO DIMENSIONS", [-46, 25, .96, -8, 9, .96], [0, .81]),
      shot("Check the|arm angle.", "The cradle tilts the phone back 18 degrees.", "SIDE VIEW  /  18°", [69, 12, .97, 100, 7, .91], [.58, 0]),
      trace("Leave room|for the plug.", "The front pocket has a separate charging lead.", "buds-lead", [38, 57, .95, -36, 70, .96]),
      shot("Try a|test piece.", "Check the fit before printing the full arm.", "20% INFILL  /  ESTIMATE", [45, 20, .98, -26, 18, .93], [1, 0]),
      end("Inspect the|dock.", "Turn it sideways and check the clearances.", 17),
    ],
  },
  {
    id: "10-speaker-i2s", slug: "voice-assistant", color: "signal", accent: "#9fb9ff",
    title: "Which way does the audio travel?", shots: [
      shot("Can you see|sound travel?", "Trace the two audio paths on a reSpeaker Lite.", "I²S  /  SCHEMATIC TRACES", [27, 26, .95, -18, 62, .91]),
      trace("Mic audio|comes in.", "The audio chip sends cleaned-up sound to D7.", "i2s-in", [-24, 73, .76, 7, 82, .73]),
      trace("Speaker audio|goes out.", "D6 carries samples back to the audio chip.", "i2s-out", [12, 81, .72, 42, 66, .78]),
      trace("Every bit|gets a beat.", "D9 carries the bit clock for the stream.", "i2s-bclk", [36, 65, .81, -22, 80, .73]),
      shot("No jumpers|for those.", "All three traces are already on the board.", "COPPER  /  reSpeaker LITE", [-29, 63, .88, 19, 24, .97], [.58, 0]),
      end("Follow the|signal.", "Select a track in the Wiring tab.", 32),
    ],
  },
];
