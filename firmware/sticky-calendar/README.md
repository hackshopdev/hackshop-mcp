# Sticky Calendar

Open firmware that turns a Seeed reTerminal Sticky into a family calendar.
It joins your Wi-Fi, downloads one to three private iCal (ICS) feeds, and
shows today plus the next few days on the 800 x 480 e-paper screen. Then it
sleeps until the next refresh (every 30 minutes by default) or until someone
presses a button.

**Status: compiles; parser tests pass; host render; not yet run on a physical
Sticky by Hackshop.** Treat the first flash as a test. Back up first (below).

Guide: <https://www.hackshop.dev/displays/sticky-calendar>

![Host render of the calendar layout with invented events](../../site/public/sticky-calendar/host-render.png)

*Host render: the firmware's own parser and layout code, run on a computer
with invented events. Not a photo of a Sticky.*

## What you need

- Seeed reTerminal Sticky (SKU 100056818), USD 49.90 at
  [seeedstudio.com](https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html),
  price checked 2026-12-19.
- A microSD card in the Sticky's slot, formatted FAT32. Keep the files
  already on it; this firmware only writes inside `sticky-calendar/`.
- A computer, a USB-C data cable and a microSD card reader.
- 2.4 GHz Wi-Fi. The ESP32-S3 cannot join 5 GHz-only networks.
- The secret iCal address of each calendar you want to show.
- [PlatformIO](https://platformio.org/install/cli) (`pip install platformio`)
  and [esptool](https://docs.espressif.com/projects/esptool/) for the backup.

## 1. Back up the Sticky first

Flashing replaces Seeed's firmware and its saved settings. The ESP32-S3 boots
its USB download mode from ROM, which flashing never touches, so a full flash
backup can always be written back. This procedure is the one
[Sticky CrossNext](https://github.com/jahirfiquitiva/sticky-crossnext/blob/v2.1.0-sticky.2/docs/flashing-sticky.md)
documents.

1. Turn the Sticky off, take out the microSD card and copy all of it,
   hidden folders included (replace `STICKY` with the card's name in
   `/Volumes`):

   ```sh
   mkdir -p ~/sticky-backup/sd && rsync -a --progress /Volumes/STICKY/ ~/sticky-backup/sd/
   ```

   On Linux the card is usually under `/media/$USER`:

   ```sh
   mkdir -p ~/sticky-backup/sd && rsync -a --progress /media/$USER/STICKY/ ~/sticky-backup/sd/
   ```

   In Windows PowerShell, replace `E:` with the card's drive letter:

   ```powershell
   robocopy E:\ $HOME\sticky-backup\sd /E /XD "System Volume Information" '$RECYCLE.BIN'
   ```

2. Put the card back, connect USB-C, and press and hold Power until the
   screen wakes. Find the port and check that esptool can reach the chip:

   ```sh
   ls /dev/cu.usbmodem*          # Linux: ls /dev/ttyACM* /dev/ttyUSB*
   PORT=/dev/cu.usbmodem1101     # use the name you saw
   esptool --chip esp32s3 --port $PORT flash-id
   ```

   Note the detected flash size. Units seen so far report 32MB. If esptool
   cannot connect after re-plugging, stop here. There is no documented
   button combination, and guesses from other boards do not apply.

3. Read the whole flash. 32 MB takes about 50 minutes at the default speed;
   faster baud rates have been reported to stop partway.

   ```sh
   esptool --chip esp32s3 --port $PORT read-flash 0x0 0x2000000 ~/sticky-backup/flash-32mb.bin
   ls -l ~/sticky-backup/flash-32mb.bin   # must be 33554432 bytes
   ```

   For a 16MB chip use `0x1000000` and expect 16777216 bytes.

   In Windows PowerShell, type the COM port instead of `$PORT` and use
   `$HOME\sticky-backup\flash-32mb.bin` instead of `~/sticky-backup/flash-32mb.bin`,
   here and when restoring. PowerShell before 7.6 does not expand `~` for esptool,
   and esptool only opens the file after the 50-minute read.

### Restore Seeed's firmware

```sh
esptool --chip esp32s3 --port $PORT --baud 921600 write-flash 0x0 ~/sticky-backup/flash-32mb.bin
rsync -a --delete --progress ~/sticky-backup/sd/ /Volumes/STICKY/
```

`--delete` removes anything on the card that isn't in the backup, so check the
card's name first.

Seeed also offers its factory firmware at
<https://www.seeedstudio.com/sticky/playground/official-firmware/>.

## 2. Check which screen your Sticky has

Seeed changed the display controller from SSD1677 to SSD2677
(PCN20261111-001, 11 November 2026, part 100056818). Both drive the same
800 x 480 mono glass. This firmware supports both and works out which one is
fitted:

1. It sends command `0x70` and reads one byte back, first on MISO (Seeed's
   method), then on the data line (CrossNext's method). `0x07` means SSD2677;
   any other value that is not `0x00` or `0xFF` means SSD1677.
2. If both reads float, it watches the BUSY line after a reset: SSD2677 is
   ready HIGH, SSD1677 ready LOW.
3. If the chosen driver never gets the panel ready, it tries the other one.

If neither works, the screen stays as it was, the buzzer beeps three times
and `sticky-calendar/status.txt` on the card says why. The serial log at
115200 baud prints the probe result, for example
`[panel] 0x70 read: MISO 0x07, data line 0x07`. You can force a controller
with `panel = ssd1677` or `panel = ssd2677` in the config.

## 3. Write the settings file

Copy [`config.example.txt`](config.example.txt) to the card as
`sticky-calendar/config.txt` and fill it in:

```ini
wifi_ssid = Home Wi-Fi
wifi_password = your Wi-Fi password
ics_url = https://calendar.google.com/calendar/ical/.../private-.../basic.ics
timezone = America/Chicago
```

Optional: `ics_url_2`, `ics_url_3`, `title`, `days` (1 to 7, default 4),
`refresh_minutes` (10 to 1440, default 30), `clock = 24h`, `rotate = 180`,
`panel = auto | ssd1677 | ssd2677`.

`timezone` takes an IANA name from the table in `src/caltime.cpp` (about 40
common zones plus Outlook's Windows names) or any POSIX TZ string, such as
`CET-1CEST,M3.5.0,M10.5.0/3`.

**The ICS address is a password.** Anyone who has it can read every event,
for as long as the link works. Keep it only on the card. Do not paste it into
a chat, an issue, a screenshot or a commit. If it leaks, reset it in your
calendar's settings (Google Calendar: Settings → your calendar → Integrate
calendar → Secret address in iCal format → Reset) and update the card. The
firmware only accepts `https://` (and `webcal://`, read as https) and only
prints the host name in its log.

## 4. Build and flash

```sh
cd firmware/sticky-calendar
pio run                                   # build
pio run -t upload --upload-port $PORT     # flash
pio device monitor -b 115200              # optional: watch the log
```

## Using it

- Any button refreshes now.
- Hold the power button for 3 seconds to turn the calendar off. On battery
  the Sticky switches off; on USB power it sleeps until the next press.
- Otherwise it refreshes every `refresh_minutes` and just after midnight.
- If the network is down it shows the copy saved on the card and says
  "Offline" in the corner. Errors (no card, bad settings, no Wi-Fi, wrong
  password, refused link, not an iCal feed, certificate problems) get a full
  screen that says what to change.

## What the parser handles

All-day and timed events, multi-day events, `TZID`, UTC and floating times,
`DTEND` or `DURATION`, `RRULE` with `FREQ=DAILY|WEEKLY|MONTHLY|YEARLY`,
`INTERVAL`, `COUNT`, `UNTIL`, `BYDAY` (including `2TU` and `-1FR`),
`BYMONTHDAY`, `BYMONTH` and `WKST`, `EXDATE`, moved or cancelled instances
(`RECURRENCE-ID`), cancelled events and folded lines. Rules with `BYSETPOS`,
`BYWEEKNO`, `BYYEARDAY` or hourly frequencies show only their first date and
are counted in the footer. `VTIMEZONE` blocks are not read: the zone name is
looked up in the built-in table, and an unknown name falls back to the
calendar's `X-WR-TIMEZONE`, then to your `timezone`.

## Limits

- Not yet run on a physical Sticky by Hackshop. The panel sequences, pin map,
  power latch and probe come from Seeed's Arduino library and from CrossNext,
  which were run on real units, but this firmware itself has not been.
- The mounting orientation is unconfirmed. If the picture is upside down,
  set `rotate = 180`.
- Latin text only. The fonts cover Latin-1 and common punctuation; Japanese,
  Chinese, Korean, Cyrillic and emoji appear as `?`.
- Every refresh is a full e-paper refresh (about 2 to 3 seconds of flashing).
- HTTPS trusts the 18 root certificates in `src/roots.h` (Google, DigiCert,
  Microsoft, GlobalSign, Let's Encrypt, Sectigo/USERTrust, Amazon). Run
  `tools/make_roots.py` to add another.
- Battery life and sleep current have not been measured.
- Touch, the microphone and the sensors are not used.

## Tests without hardware

```sh
sh test/host/run.sh        # parser, time zone, config and layout tests, then PNG renders
```

This compiles the parser, layout and config code for your computer, runs 94
checks, then draws `test/host/demo.ics` (invented events) to
`build/host/host-render.png` and `build/host/host-render-error.png`.

## Files

| Path | What it does |
| --- | --- |
| `src/main.cpp` | Boot, power latch, Wi-Fi, HTTPS download, sleep |
| `src/panel.cpp` | SSD1677 and SSD2677 drivers and the probe |
| `src/ics.cpp` | Streaming iCalendar reader and RRULE expansion |
| `src/caltime.cpp` | Dates, POSIX time zones and the zone-name table |
| `src/layout.cpp` | The agenda and message screens |
| `src/gfx.cpp` | 1-bit framebuffer and text |
| `src/config.cpp` | `config.txt` reader |
| `src/fonts.h` | Geist, rasterised by `tools/make_fonts.py` |
| `src/roots.h` | Root certificates, made by `tools/make_roots.py` |

## Credits and licences

This firmware is MIT licensed (see [LICENSE](LICENSE)). It contains no code
copied from the projects below, but its controller sequences, pin map and
probe follow them, and all three are MIT licensed:

- [Sticky CrossNext](https://github.com/jahirfiquitiva/sticky-crossnext)
  v2.1.0-sticky.2 by Jahir Fiquitiva, Mario Ruiz and the CrossPoint Reader
  organization: SSD1677 Sticky settings, the `0x70` data-line read, the board
  profile, power latch and deep-sleep rail handling, and the backup guide.
- The SSD2677 driver by Loi Tran ([@loitq07](https://github.com/loitq07)),
  shipped in CrossNext.
- [Seeed_GFX2](https://github.com/Seeed-Studio/Seeed_GFX2) by Seeed Studio,
  commit `12f48b9`: `Driver_Sticky_Auto` (MISO probe, BUSY polarity, retry
  the other driver), and the board configuration.

The Geist typeface is by Vercel under the SIL Open Font License 1.1; see
[FONT-LICENSE.txt](FONT-LICENSE.txt). `src/fonts.h` is a bitmap rendering of
it.

Sources checked 2026-12-19:

- Seeed product page and PCN:
  <https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html>,
  <https://files.seeedstudio.com/wiki/reterminal_sticky/res/PCN-100056818_reTerminal_Sticky_v1.0.pdf>
- Seeed hardware overview and Arduino guide:
  <https://www.seeedstudio.com/sticky/docs/en/device-guide/hardware-overview>,
  <https://www.seeedstudio.com/sticky/docs/en/device-guide/arduino-basics/>
- RFC 5545 (iCalendar): <https://www.rfc-editor.org/rfc/rfc5545>
