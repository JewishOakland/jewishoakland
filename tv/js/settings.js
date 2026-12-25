/* Chabad Oakland TV: settings. This is the only file you should need to edit.
   Day-to-day slides and videos are managed on the WordPress page named in slidesPage (see README.md). */
window.TV_SETTINGS = {
  site: 'https://www.jewishoakland.org',
  timeZone: 'America/Los_Angeles',
  latitude: 37.8107,
  longitude: -122.2437,
  candleMinutes: 18,                       // candle lighting this many minutes before sunset

  // The left side of the screen
  portrait: {
    src: 'https://www.jewishoakland.org/wp-content/uploads/2026/12/tv-rebbe-tallis.jpg', // any picture in the Media Library; it's cropped to the arch
    title: 'The Lubavitcher Rebbe',
    subtitle: 'Rabbi Menachem Mendel Schneerson'
  },
  org: {
    name: 'Chabad Jewish Center of Oakland',
    web: 'jewishoakland.org',
    mark: 'https://www.jewishoakland.org/wp-content/uploads/2026/12/tv-chabad-oakland-logo-gold.png'  // the Chabad Oakland logo, above the name
  },
  sparks: 40,                              // gold sparks drifting up behind the screen; 0 for none (they always stop on Shabbat)
  castSparks: 16,                          // fewer on a TV with Chromecast built in, which has less power

  // Showing the screen on a TV with Chromecast built in (the Vizio), from tv/cast.html. It uses DashCast, a free,
  // open-source Cast app (github.com/madmod/dashcast) that shows a web page full screen; no registration needed.
  //   reloadHours  DashCast reloads the whole page this often (0 = never). The page already refreshes its
  //                information every 10 minutes and reloads itself at reloadAt, so this is only a safety net.
  dashCast: { appId: '84912283', namespace: 'urn:x-cast:com.madmod.dashcast', reloadHours: 0 },

  // The line along the bottom; each part is separated by a small star
  footer: ['Zmanim for Oakland, CA', '3014 Lakeshore Ave · (510) 545-6770', 'Shacharis Monday–Friday at 7:30 AM'],

  // Where the screen gets its information. Paths are on the site above.
  eventsFeed: '/civicrm/event/ical/?reset=1&list=1',
  kiddushBoard: '/wp-json/kiddush/v1/board',
  studyFeed: '/wp-json/chabad-tv/v1/study',   // today's Chitas and Rambam (from chabad.org, through the site)
  calendarFeed: '/wp-json/chabad/v1/calendar', // the site's calendar, with the flyers of featured events
  hayomYomFeed: '/tv/data/hayomyom.json',  // Hayom Yom for every day of the year (see README.md)
  weather: true,                           // the current weather beside the clock, from Open-Meteo (free, no account)
  kiddushPage: 'https://www.jewishoakland.org/shul/kiddush-sponsorship/',
  kiddushShort: 'jewishoakland.org/shul/kiddush-sponsorship', // printed under the QR code
  slidesPage: 'tv-slides',                 // slug of the WordPress page whose pictures and videos are the slides; '' to turn off

  // Shown on the Shabbat card when the events calendar has them that Friday or Shabbat
  shabbatServices: ['Kabbalat Shabbat', 'Shabbat Services'],

  // Upcoming events card
  eventDays: 14,                           // how far ahead to list
  eventsPerPage: 4,
  maxEventPages: 3,
  hideFromList: ['Shacharis'],             // daily services that would crowd the list

  // The screen shows its home view (zmanim, study, events) for homeSeconds, then slidesPerTurn slides, and back.
  // The slides are the flyers of upcoming featured events (mark an event featured on the site, with a picture, to add it),
  // plus anything on the TV Slides page and in `slides` below.
  homeSeconds: 40,
  rotateSeconds: 10,                       // the events and Kiddush card turns its page this often
  hayomYomSeconds: 30,                     // except the Hayom Yom page, which stays up longer to be read
  slidesPerTurn: 2,

  // Extra slides, shown after the WordPress page's slides (or on their own if there is no page).
  // { type: 'image', src: 'https://…/photo.jpg', seconds: 12 }
  // { type: 'video', src: 'https://…/clip.mp4' }               plays to the end, muted
  // { type: 'youtube', id: 'dQw4w9WgXcQ' }                       plays to the end, muted
  // { type: 'page', src: 'https://docs.google.com/…/embed', seconds: 60 }   any web page, e.g. published Google Slides
  // { type: 'text', title: 'Welcome', text: 'A line or two', background: 'https://…/photo.jpg', seconds: 10 }
  slides: [],

  secondsPerSlide: 12,
  maxVideoMinutes: 10,                     // move on after this even if a video hasn't ended

  // Flyer slides: every featured event up to `days` ahead (the site's calendar looks 8 months ahead), at most `max` of
  // them. If the calendar can't be read, slides are made from the events feed instead, for one-off events (titles on
  // the calendar at most maxRepeats times)
  eventSlides: { days: 365, max: 20, maxRepeats: 3 },
  kiddushSlide: false,                     // a full slide of the coming Kiddush weeks (the Kiddush is also on the events card)
  generatedEvery: 1,                       // one flyer after each of your own slides

  // On Shabbat and Yom Tov, from candle lighting to havdalah:
  //   'static'  a still "Shabbat Shalom" screen with the times and Kiddush sponsor. No clock, slides or video
  //   'normal'  keep running as usual
  shabbat: 'static',

  refreshMinutes: 10,                      // check the website for changes this often
  refreshHours: 3,                         // reload the whole page this often, to keep the TV's browser fresh, Shabbat too
                                           // (never during a slide, and only when the website answers); 0 = never
  reloadAt: '03:30'                        // reload the whole page daily at this time to pick up changes to this app
};
