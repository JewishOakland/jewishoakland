# Chabad Oakland TV screen

A full-screen page for the 75-inch 4K TV at the Chabad Center. It is plain HTML, CSS and JavaScript, with no build step. It keeps itself up to date from jewishoakland.org, so day to day nobody has to touch it.

## What's on the screen

The look follows a gold and copper palette on deep brown, with small gold sparks drifting up behind everything.

| Area | What it shows | Where it comes from |
| --- | --- | --- |
| Left | A portrait of the Rebbe in an arched frame, then the center's logo, name and website | Pictures in the WordPress Media Library ("TV screen: …"), set in `js/settings.js` |
| Top | Clock, a small icon with the current weather and temperature, today's date, the Hebrew date in English and in Hebrew (it changes at sunset) | The TV's clock, always in Oakland time; [Open-Meteo](https://open-meteo.com) (free, no account; set `weather: false` to hide it); Hebcal |
| This Shabbat | Parsha in English and Hebrew, Kabbalat Shabbat and Shabbat Services times, candle lighting (with "in 3 days") and Shabbat ends | Hebcal (18 minutes, 8.5°) and the events calendar |
| Zmanim | Dawn, sunrise, latest Shema and Tefillah (Alter Rebbe), midday, earliest Mincha, sunset, nightfall. Times already past are dimmed; the next one is lit | Hebcal, for 3014 Lakeshore Ave |
| Today's Study | Chumash, Tehillim, Tanya, Rambam (3 and 1 chapters) and Sefer HaMitzvot | chabad.org's Daily Study, through the site (see below) |
| Upcoming Events / Hayom Yom / Kiddush | A card that turns its page every 10 seconds: the next two weeks of events (four at a time, with "Today", "Tomorrow" or "In 5 days"), then today's Hayom Yom (30 seconds or more; very long entries scroll slowly), then this week's Kiddush sponsor or "Open for sponsorship" with a QR code | The CiviCRM events calendar, `data/hayomyom.json` and the Kiddush board |
| Slides | Every 40 seconds two slides take over the whole screen: the flyers of upcoming events, each with its date, "In 5 days" and a QR code to register, plus any extra pictures or videos | Featured events with a picture on the site's calendar; the **TV Slides** page in WordPress |
| Bottom line | Location, address and phone, and the daily Shacharis | `footer` in `js/settings.js` |

From candle lighting until havdalah on Shabbat and Yom Tov, the screen switches to a still "Shabbat Shalom" (or "Good Yom Tov") page with the times and the Kiddush sponsor. Nothing moves or changes on it: no clock, sparks, slides or video. To keep the screen running as usual instead, set `shabbat: 'normal'` in `js/settings.js`. Many shuls also put the TV on a power timer for Shabbat. Check with the Rabbi which is preferred.

The screen checks the website every 10 minutes. It reloads itself at 3:30 AM each day, and every 3 hours (`refreshHours`) to keep the TV's browser from running low on memory; that reload waits for the home view, also runs on Shabbat and Yom Tov (the still screen comes straight back from the saved times, so nothing flashes), and only happens when the website answers. If the internet drops, it keeps showing the last information it had.

## Putting it on the website

The events calendar only shares its data with pages on jewishoakland.org, so the screen must be served from the site itself. Upload the whole `tv/` folder (without `tests/`, `server/` and `tools/`) to the site's web root, so it opens at:

**https://www.jewishoakland.org/tv/**

It doesn't interfere with WordPress. The page is marked `noindex` so search engines leave it alone. The folder's `.htaccess` needs `DirectoryIndex index.html`, because the site's main `.htaccess` only looks for `index.php`.

Today's Study comes from chabad.org, which browsers can't read from another site. Copy `server/tv-daily-study.php` to `wp-content/mu-plugins/`; it answers at `/wp-json/chabad-tv/v1/study`, checks chabad.org at most once an hour, and keeps the last good answer.

Hayom Yom comes from `data/hayomyom.json`: the text for every day of the year, keyed by Hebrew date ("Tevet 12", "Adar II 14"), with Chabad.org's credit. It was copied from [netzih/chabad-display](https://github.com/netzih/chabad-display/blob/main/data/hayomyom.json), which has no licence of its own; the text is Hayom Yom as published by Chabad.org. The file is kept on the site rather than in this repository because of its size; to put it back, run `curl -o tv/data/hayomyom.json https://raw.githubusercontent.com/netzih/chabad-display/main/data/hayomyom.json` and upload it to `/tv/data/`. The day changes at sunset, with the Hebrew date. In a year with one Adar, the Adar II entries are used.

Cloudflare keeps copies of the `.js`, `.css` and image files for up to 4 hours. After changing one, raise the `?v=` number after its name in `index.html` so the TV fetches the new copy.

## Adding slides and videos

Slides take over the whole screen, two at a time, every 40 seconds (`homeSeconds` and `slidesPerTurn` in `js/settings.js`). A flyer fills the screen above a bar with the event's name, date, "In 5 days" and a QR code to register.

**Event flyers come on by themselves.** Every event marked as featured on the site's calendar that has a picture (the same ones shown on the home page) gets a slide with its flyer, from now until the event is over, as far ahead as the calendar goes (8 months). Wide flyers, a little over twice as wide as they are tall, fill the space best. If an event has no picture, it doesn't get a slide.

For anything else, such as a video, a photo from last week, or a flyer that isn't a calendar event, use the TV Slides page:

Make a WordPress **page** with the slug `tv-slides`. Title it "TV Slides" and publish it; it doesn't need to be in any menu. Whatever you put in it becomes the slides, in order:

- **Image** or **Gallery** block: each picture is one slide, shown for 12 seconds. To show one picture longer or shorter, put the number of seconds in its alt text, for example `20s`.
- **Video** block (an MP4 uploaded to the Media Library): plays to the end, muted.
- **YouTube** embed block, or a YouTube link: plays to the end, muted. Some videos have embedding turned off by their owner. Those are skipped.
- **Custom HTML** block with an `<iframe>`: shows that page for 12 seconds. This works for a published Google Slides deck.

Changes appear on the TV within 10 minutes. Slides fill the whole screen, so 16:9 pictures at least 2560 pixels wide look best. Other shapes are shown whole, on a blurred copy of themselves.

Slides that should always be there can also go in `slides` in `js/settings.js`. The file explains each kind, including a text slide with a headline over a photo.

If the site's calendar can't be read, the screen makes plain event slides from the events feed instead, for events that aren't weekly.

## Settings

Everything adjustable is in `js/settings.js`, with a comment on each line: the portrait and logo, the number of sparks, the bottom line, slide timing, how many days of events to list, which events to leave out of the list, and the Shabbat behaviour.

## Setting up the TV

Most TVs' built-in browsers are slow and fall asleep. A small streaming stick or mini PC on the TV's HDMI works better:

- **Android TV, Google TV or Fire TV stick (4K model)**: install **Fully Kiosk Browser**. Set the start URL to `https://www.jewishoakland.org/tv/`, turn on *Autoplay videos*, *Keep screen on* and *Launch on boot*, and hide the status and navigation bars.
- **Mini PC or old laptop with Chrome**: start Chrome full screen with
  `chrome --kiosk --autoplay-policy=no-user-gesture-required https://www.jewishoakland.org/tv/`
  and add that to the computer's start-up programs.

### Vizio and other TVs with Chromecast built in

A Vizio can't install apps or open a web page by itself, but it has Chromecast built in. The screen runs on it inside **DashCast** (Cast app ID `84912283`, [github.com/madmod/dashcast](https://github.com/madmod/dashcast)), a free, open-source Cast app that shows a web page full screen. No registration, fee or extra box is needed.

**Starting it:** open **https://www.jewishoakland.org/tv/cast.html** in Chrome on an Android phone or a computer, on the center's Wi-Fi, tap the button and choose the TV. The page sends DashCast the screen's address (`/tv/?cast=1`), and the screen then stays on the TV until the TV is switched off, even after the phone leaves. Opening the page again on the same phone or computer reconnects to the TV without reloading it, and offers a *Reload the screen* button. iPhones can't start it.

How it behaves on the TV:

- DashCast shows the page in a frame. The `/tv/` files are sent without an `X-Frame-Options` header, which is what allows this; if the site ever adds one for every file, leave `/tv/` out.
- With `?cast=1` the page draws fewer sparks (`castSparks`) and no blurred backgrounds, because the TV has less power than a computer.
- The page refreshes its information every 10 minutes and reloads itself at 3:30 AM, inside DashCast too. DashCast can also reload the whole page on a timer (`dashCast.reloadHours` in `js/settings.js`), but that is off: a reload during Shabbat would flash the still screen.
- If DashCast is ever told to open the page directly instead of in its frame ("force"), the page keeps the Cast session alive itself.
- DashCast is run by its author on GitHub Pages and uses an older Google receiver library. If either stops working, the screen will need another receiver.

On the TV: *System → CEC* on, *Power Mode → Quick Start*, *Auto Power Off → Off*.

**After the TV restarts.** Nothing on the TV can reopen the screen by itself: Chromecast has no "open this app when switched on" setting, and a web page can only start casting when someone taps. Something on the center's Wi-Fi has to ask the TV. `tools/keep-screen-on.py` does that from any computer that stays on at the center, or from an old Android phone with Termux. Once a minute it checks the TV, and when the TV is on and showing nothing else, it opens the screen in DashCast. It leaves the TV alone when someone is casting something else, and it doesn't switch on a TV that is off unless given `--wake`.

    pip install pychromecast
    python3 tools/keep-screen-on.py --list
    python3 tools/keep-screen-on.py --tv "Main Room TV" --hours 6-23

Run it at start-up (Windows: Task Scheduler, "At log on"; Mac: a Login Item; Linux: a systemd service or `@reboot` in cron). If the center has Home Assistant, the [DashCast integration](https://github.com/AlexxIT/DashCast) can do the same with an automation.

A streaming stick with Fully Kiosk Browser (above) is the other way: it opens the screen by itself whenever the power comes on.

Set the device to 4K output (3840 × 2160) and turn off screen savers and sleep. The page is drawn at 1920 × 1080 and scaled to fit exactly, so it looks the same at any resolution and stays sharp in 4K. Turn off the TV's own overscan ("Just Scan", "Screen Fit" or "Full Pixel") so the edges aren't cut off.

## Previewing

Open the page in any browser on a computer. Press F11 for full screen. To see how it will look at another time, add `?now=` with a date and time, for example:

- `https://www.jewishoakland.org/tv/?now=2026-11-14T11:00:00-08:00` shows Shabbat morning.
- `https://www.jewishoakland.org/tv/?now=2026-12-08T15:00:00-08:00` shows a Chanukah afternoon.

Opened from anywhere other than jewishoakland.org, the page can't read the events calendar, so the events list and event slides stay empty there.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page |
| `cast.html` | The "Show on the TV" button for TVs with Chromecast built in |
| `css/tv.css` | Colours, type and layout. Colours are at the top, in `:root` |
| `js/settings.js` | The settings above |
| `js/feeds.js` | Reads the events calendar, Kiddush board, Hebcal and the slides page. No screen code, so it can be tested |
| `js/tv.js` | Runs the screen: clock, Shabbat card, zmanim, study, the events and Kiddush card, slides and videos, sparks and the Shabbat page |
| `tools/keep-screen-on.py` | Reopens the screen on the Vizio after it restarts (runs on a computer at the center) |
| `server/tv-daily-study.php` | The WordPress add-on that passes on today's study from chabad.org |
| `tests/feeds.test.js` | Tests for `feeds.js`. Run `node --test tv/tests/*.test.js` |

QR codes are drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), loaded from cdnjs.
