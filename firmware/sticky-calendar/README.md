# Sticky Calendar

Open firmware that turns a Seeed reTerminal Sticky into a family calendar.
It joins your Wi-Fi, downloads one to three private iCal (ICS) feeds, and
shows today plus the next few days on the 800 x 480 e-paper screen. Then it
sleeps until the next refresh (every 30 minutes by default) or until someone
presses a button.

**Status: compiles; parser tests pass; host render; not yet run on a physical
Sticky by Hackshop.** Treat the first flash as a test. Back up first (below).

[English guide](https://www.hackshop.dev/displays/sticky-calendar) · [日本語の手順](https://www.hackshop.dev/ja/displays/sticky-calendar) · [日本語の設定例](config.example.ja.txt)

![Host render of the calendar layout with invented events](../../site/public/sticky-calendar/host-render.png)

![東京時間で架空の予定を描いたPC上の表示例](../../site/public/sticky-calendar/host-render-ja.png)

*The firmware’s parser and layout code drew both examples on a computer with invented events. These are software previews. 実機写真ではありません。*

## What you need

- Seeed reTerminal Sticky (SKU 100056818), USD 49.90 at
  [seeedstudio.com](https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html),
  price checked 2026-12-31.
- A microSD card in the Sticky's slot, formatted FAT32. Keep the files
  already on it; this firmware only writes inside `sticky-calendar/`.
- A computer, a USB-C data cable and a microSD card reader.
- 2.4 GHz Wi-Fi. The ESP32-S3 cannot join 5 GHz-only networks.
- The secret iCal address of each calendar you want to show.
- [PlatformIO](https://platformio.org/install/cli) (`pip install platformio`)
  and [esptool](https://docs.espressif.com/projects/esptool/) for the backup.

## 1. Back up the Sticky first

Flashing replaces Seeed's firmware and its saved settings. Stop unless you
can reach this unit, back up the card and the full flash, and verify the
backup sizes. Keep a separate private copy of previous backups. Hackshop
has not tested recovery on physical hardware. The procedure follows the one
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

Save newer data first. The next command overwrites flash. Verify the
port, confirmed size and backup from this exact device. The example uses
the 32 MB file from the previous step.

```sh
esptool --chip esp32s3 --port $PORT write-flash 0x0 ~/sticky-backup/flash-32mb.bin
```

For the card, use a fresh FAT32 card or make a separate backup of its
current contents first. Verify the source and destination. This macOS
example previews the changes without copying.

```sh
rsync -ani ~/sticky-backup/sd/ /Volumes/STICKY/
```

After checking the list, this copies the files. Matching files can be
overwritten. Extra files, including saved calendars, stay on the card.

```sh
rsync -a --progress ~/sticky-backup/sd/ /Volumes/STICKY/
```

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

Copy [the English example](config.example.txt) or [the Tokyo example](config.example.ja.txt)
to the card as `sticky-calendar/config.txt`. Keep the file in UTF-8. Enter
your settings on the card only. The following example uses Chicago time.

```ini
wifi_ssid = Home Wi-Fi
wifi_password = your Wi-Fi password
ics_url = https://calendar.google.com/calendar/ical/.../private-.../basic.ics
timezone = America/Chicago
```

Set `language = ja` for Japanese dates, weekday names and refresh labels.
English is the default. The clock format is independent. Use `clock = 24h`
and `timezone = Asia/Tokyo` for Japan. Diagnostics and `Busy` stay in English.

Optional settings include `ics_url_2`, `ics_url_3`, `title`, `days` (1 to 7, default 4),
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
pio run
```

Before flashing, verify the port and backups above. If the build failed or
you are unsure about recovery, stop. Run the upload yourself.

```sh
pio run -t upload --upload-port $PORT
```

Then monitor the verified port locally.

```sh
pio device monitor --port $PORT -b 115200
```

## Using it

- Any button refreshes now.
- Hold the power button for 3 seconds to turn the calendar off. On battery
  the Sticky switches off; on USB power it sleeps until the next press.
- Otherwise it refreshes every `refresh_minutes` and just after midnight.
- Start with an invented event. Move it by 30 minutes, refresh and check the
  new time. `Updated` appears only after every feed was saved and read.
  `Offline` or `Partial` means some entries can be missing or stale. Check
  the network and links. The board will retry within ten minutes. When no
  calendar is available, check the screen for troubleshooting steps.

### Privacy and saved copies

Use a calendar containing only events the household should see. Explicitly
private or confidential titles appear as `Busy` on screen. The time is still
visible. Moved exceptions inherit a private series' protection within a feed.
Above 64 private series in a feed, the parser masks titles of all its
exceptions. Never rely on these labels to filter a whole personal calendar.

The card and any backups can contain **unencrypted** Wi-Fi settings,
secret URLs and complete calendar contents, including private events.
Keep them private. Each saved copy (`feed-N.bin`, `.tmp` or `.bak`, starting
at slot zero) begins with a 32-byte URL fingerprint followed by the feed.
A changed or reordered URL needs a successful download in its new slot.
Old `cache-N.ics` files are ignored and may still contain private data.
Changing a link or reinstalling firmware does not erase old files.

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
- The font includes Latin-1, kana and all 6,355 kanji in JIS X 0208 levels
  1 and 2. Rare characters and emoji outside the subset appear as `?`.
  Check family names with invented events before relying on the display.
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

This compiles the parser, layout and configuration code on the host, tests
saved-feed failure cases with simulated storage, and renders invented days
from `test/host/demo.ics` and `test/host/tokyo.ics`. The English and Japanese
PNG files and an example error screen are written under `build/host/`.

## Files

| Path | What it does |
| --- | --- |
| `src/main.cpp` | Boot, power latch, Wi-Fi, HTTPS download, sleep |
| `src/panel.cpp` | SSD1677 and SSD2677 drivers and the probe |
| `src/ics.cpp` | Streaming iCalendar reader and RRULE expansion |
| `src/caltime.cpp` | Dates, POSIX time zones and the zone-name table |
| `src/layout.cpp` | The agenda and message screens |
| `src/gfx.cpp` | 1-bit framebuffer and text |
| `src/feed_cache.h` | Validates the download envelope and manages saved copies |
| `src/japanese-font.h` | Bitmap subset generated by `tools/make_japanese.py` |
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

The Japanese bitmap subset uses [GNU Unifont JP 17.0.04](https://unifoundry.com/pub/unifont/unifont-17.0.04/font-builds/).
Its glyphs remain under the SIL Open Font License 1.1. See
[JAPANESE-FONT-LICENSE.txt](JAPANESE-FONT-LICENSE.txt) for credits and the
license. Run `tools/make_japanese.py` with the corresponding local
`.hex.gz` file to reproduce the table. The script verifies the source
checksum before writing the header to standard output.

Hardware sources checked 2026-12-19:

- Seeed product page and PCN:
  <https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html>,
  <https://files.seeedstudio.com/wiki/reterminal_sticky/res/PCN-100056818_reTerminal_Sticky_v1.0.pdf>
- Seeed hardware overview and Arduino guide:
  <https://www.seeedstudio.com/sticky/docs/en/device-guide/hardware-overview>,
  <https://www.seeedstudio.com/sticky/docs/en/device-guide/arduino-basics/>
- RFC 5545 (iCalendar): <https://www.rfc-editor.org/rfc/rfc5545>
