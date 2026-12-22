# Chabad Oakland TV screen

A full-screen page for the 75-inch 4K TV at the Chabad Center. It is plain HTML, CSS and JavaScript, with no build step. It keeps itself up to date from jewishoakland.org, so day to day nobody has to touch it.

## What's on the screen

The look follows a gold and copper palette on deep brown, with small gold sparks drifting up behind everything.

| Area | What it shows | Where it comes from |
| --- | --- | --- |
| Left | A portrait of the Rebbe in an arched frame, then the center's logo, name and website | Two pictures in the WordPress Media Library ("TV screen: …"), set in `js/settings.js` |
| Top | Clock, today's date, the Hebrew date in English and in Hebrew (it changes at sunset) | The TV's clock, always in Oakland time; Hebcal |
| This Shabbat | Parsha in English and Hebrew, Kabbalat Shabbat and Shabbat Services times, candle lighting (with "in 3 days") and Shabbat ends | Hebcal (18 minutes, 8.5°) and the events calendar |
| Zmanim | Dawn, sunrise, latest Shema and Tefillah (Alter Rebbe), midday, earliest Mincha, sunset, nightfall. Times already past are dimmed; the next one is lit | Hebcal, for 3014 Lakeshore Ave |
| Today's Study | Chumash, Tehillim, Tanya, Rambam (3 and 1 chapters) and Sefer HaMitzvot | chabad.org's Daily Study, through the site (see below) |
| Upcoming Events / Kiddush | A card that turns its page every 10 seconds: the next two weeks of events (four at a time, with "Today", "Tomorrow" or "In 5 days"), then this week's Kiddush sponsor or "Open for sponsorship" with a QR code | The CiviCRM events calendar and the Kiddush board |
| Slides | Every 40 seconds the zmanim, study and events step aside for two slides: the flyers of upcoming events, each with its date, "In 5 days" and a QR code to register, plus any extra pictures or videos | Featured events with a picture on the site's calendar; the **TV Slides** page in WordPress |
| Bottom line | Location, address and phone, and the daily Shacharis | `footer` in `js/settings.js` |

From candle lighting until havdalah on Shabbat and Yom Tov, the screen switches to a still "Shabbat Shalom" (or "Good Yom Tov") page with the times and the Kiddush sponsor. Nothing moves or changes on it: no clock, sparks, slides or video. To keep the screen running as usual instead, set `shabbat: 'normal'` in `js/settings.js`. Many shuls also put the TV on a power timer for Shabbat. Check with the Rabbi which is preferred.

The screen checks the website every 10 minutes. It reloads itself at 3:30 AM each day. If the internet drops, it keeps showing the last information it had.

## Putting it on the website

The events calendar only shares its data with pages on jewishoakland.org, so the screen must be served from the site itself. Upload the whole `tv/` folder (without `tests/` and `server/`) to the site's web root, so it opens at:

**https://www.jewishoakland.org/tv/**

It doesn't interfere with WordPress. The page is marked `noindex` so search engines leave it alone. The folder's `.htaccess` needs `DirectoryIndex index.html`, because the site's main `.htaccess` only looks for `index.php`.

Today's Study comes from chabad.org, which browsers can't read from another site. Copy `server/tv-daily-study.php` to `wp-content/mu-plugins/`; it answers at `/wp-json/chabad-tv/v1/study`, checks chabad.org at most once an hour, and keeps the last good answer.

Cloudflare keeps copies of the `.js`, `.css` and image files for up to 4 hours. After changing one, raise the `?v=` number after its name in `index.html` so the TV fetches the new copy.

## Adding slides and videos

Slides appear in the lower right of the screen, two at a time, every 40 seconds (`homeSeconds` and `slidesPerTurn` in `js/settings.js`).

**Event flyers come on by themselves.** Every event marked as featured on the site's calendar that has a picture (the same ones shown on the home page) gets a slide with its flyer, from now until the event is over, up to 60 days ahead. Wide flyers, about 2.5 times as wide as they are tall, fill the space best. If an event has no picture, it doesn't get a slide.

For anything else, such as a video, a photo from last week, or a flyer that isn't a calendar event, use the TV Slides page:

Make a WordPress **page** with the slug `tv-slides`. Title it "TV Slides" and publish it; it doesn't need to be in any menu. Whatever you put in it becomes the slides, in order:

- **Image** or **Gallery** block: each picture is one slide, shown for 12 seconds. To show one picture longer or shorter, put the number of seconds in its alt text, for example `20s`.
- **Video** block (an MP4 uploaded to the Media Library): plays to the end, muted.
- **YouTube** embed block, or a YouTube link: plays to the end, muted. Some videos have embedding turned off by their owner. Those are skipped.
- **Custom HTML** block with an `<iframe>`: shows that page for 12 seconds. This works for a published Google Slides deck.

Changes appear on the TV within 10 minutes. The slide area is about 5:2, so wide pictures fill it best; use pictures at least 2400 pixels wide. Other shapes are shown whole, on a blurred copy of themselves.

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
| `css/tv.css` | Colours, type and layout. Colours are at the top, in `:root` |
| `js/settings.js` | The settings above |
| `js/feeds.js` | Reads the events calendar, Kiddush board, Hebcal and the slides page. No screen code, so it can be tested |
| `js/tv.js` | Runs the screen: clock, Shabbat card, zmanim, study, the events and Kiddush card, slides and videos, sparks and the Shabbat page |
| `server/tv-daily-study.php` | The WordPress add-on that passes on today's study from chabad.org |
| `tests/feeds.test.js` | Tests for `feeds.js`. Run `node --test tv/tests/*.test.js` |

QR codes are drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), loaded from cdnjs.
