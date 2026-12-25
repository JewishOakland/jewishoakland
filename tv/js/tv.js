/* Chabad Oakland TV: the clock and dates, this Shabbat, today's zmanim and study, upcoming events, the Kiddush
   board, and your slides and videos, which take over the lower part of the screen in turns.
   Add ?now=2026-11-14T11:00:00-08:00 to the address to preview the screen at another time. */
(function () {
  'use strict';

  var S = window.TV_SETTINGS, F = window.Feeds, TZ = S.timeZone;
  var data = { events: [], board: {}, hebcal: [], pageSlides: [], study: null, calendar: null, zmanim: null, hebDate: null, hebRaw: null, hayomYom: null };
  var playlist = [], index = 0, timer = null, current = null, showing = 0, failures = 0, resting = false;
  var pages = [], page = 0, pageTimer = null, homeTimer = null, inSpot = false, spotLeft = 0;
  var startedAt = Date.now(), zmanimDay = '', hebKey = '';

  function $(id) { return document.getElementById(id); }
  function noop() {}

  var offset = 0, preview = new URLSearchParams(location.search).get('now');
  if (preview && !isNaN(new Date(preview))) offset = new Date(preview) - Date.now();
  function now() { return new Date(Date.now() + offset); }
  function nowStamp() { return F.stampOf(now(), TZ); }
  function today() { return F.dayOf(nowStamp()); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function clockOf(date) { return F.formatTime(F.stampOf(date, TZ)); }
  function timeHtml(date) { var t = clockOf(date).split(' '); return esc(t[0]) + '<small>' + esc(t[1]) + '</small>'; }
  function dateOf(day, opts) {
    return new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8))).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts));
  }
  function shortDate(day) { return dateOf(day, { weekday: 'short', month: 'short', day: 'numeric' }); }

  /* ---------- fit the 1920 × 1080 canvas to the screen ---------- */

  function fit() {
    var s = Math.min(innerWidth / 1920, innerHeight / 1080);
    $('screen').style.transform = 'translate(' + (innerWidth - 1920 * s) / 2 + 'px,' + (innerHeight - 1080 * s) / 2 + 'px) scale(' + s + ')';
  }
  addEventListener('resize', fit);
  fit();

  /* ---------- the fixed parts: portrait, organisation, footer ---------- */

  $('portrait').src = S.portrait.src;
  $('cap1').textContent = S.portrait.title;
  $('cap2').textContent = S.portrait.subtitle;
  $('org-mark').src = S.org.mark;
  $('org-name').textContent = S.org.name;
  $('org-web').textContent = S.org.web;
  $('foot').innerHTML = S.footer.map(esc).join('<i>✦</i>');

  // On a TV with Chromecast built in (such as the Vizio), cast.html opens this page with ?cast=1 inside the DashCast
  // app, which shows it in a frame. Those TVs have less power than a computer, so the screen draws fewer sparks and
  // no blurred backgrounds there. If DashCast opens the page directly instead of in its frame ("force"), the page
  // itself keeps the Cast session alive, and is told not to close when no phone stays connected.
  var onCast = new URLSearchParams(location.search).has('cast'), framed = window.top !== window.self;
  if (onCast) document.documentElement.className += ' cast';
  if (onCast && !framed) {
    var castSdk = document.createElement('script');
    castSdk.src = 'https://www.gstatic.com/cast/sdk/libs/caf_receiver/v3/cast_receiver_framework.js';
    castSdk.onload = function () {
      window.cast.framework.CastReceiverContext.getInstance().start({ disableIdleTimeout: true, skipPlayersLoad: true });
    };
    document.head.appendChild(castSdk);
  }

  // Gold sparks rising behind the content; settings.sparks sets how many (0 for none)
  (function () {
    var box = $('sparks'), html = '';
    for (var i = 0; i < ((onCast ? S.castSparks : S.sparks) || 0); i++) {
      var size = 2 + Math.random() * 4, dur = 12 + Math.random() * 16;
      html += '<i class="spark" style="left:' + (Math.random() * 100).toFixed(1) + '%;width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) +
        'px;animation-duration:' + dur.toFixed(1) + 's;animation-delay:-' + (Math.random() * dur).toFixed(1) + 's;--dx:' +
        Math.round(Math.random() * 120 - 60) + 'px;--o:' + (.35 + Math.random() * .55).toFixed(2) + '"></i>';
    }
    box.innerHTML = html;
  })();

  /* ---------- loading, with the last good copy kept for when the internet drops ---------- */

  // The events feed only answers pages on jewishoakland.org, so use the page's own origin there
  function siteUrl(path) {
    if (/^https?:/.test(path)) return path;
    return /(^|\.)jewishoakland\.org$/.test(location.hostname) ? path : S.site + path;
  }

  function remember(key, value) { try { localStorage.setItem('tv:' + key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ } }
  function recall(key) { try { return JSON.parse(localStorage.getItem('tv:' + key)); } catch (e) { return null; } }

  function get(key, address, json, transform) {
    return fetch(address, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return json ? r.json() : r.text();
    }).then(function (v) {
      v = transform ? transform(v) : v;
      remember(key, v);
      return v;
    }).catch(function () { return recall(key); });
  }

  var place = '&latitude=' + S.latitude + '&longitude=' + S.longitude + '&tzid=' + encodeURIComponent(TZ);

  function hebcalUrl() {
    var day = today();
    return 'https://www.hebcal.com/hebcal?v=1&cfg=json&c=on&s=on&maj=on&min=off&mod=off&nx=off&ss=off&mf=off&i=off&M=on' +
      '&b=' + S.candleMinutes + place + '&start=' + F.isoDay(F.addDays(day, -1)) + '&end=' + F.isoDay(F.addDays(day, 42));
  }

  function refresh() {
    return Promise.all([
      get('events', siteUrl(S.eventsFeed), false, function (t) { return F.parseICal(t, TZ); }),
      get('board', siteUrl(S.kiddushBoard), true),
      get('hebcal', hebcalUrl(), true, function (j) { return j.items || []; }),
      S.slidesPage
        ? get('slides', siteUrl('/wp-json/wp/v2/pages?slug=' + encodeURIComponent(S.slidesPage) + '&_fields=content'), true, function (j) {
          return j && j[0] ? F.slidesFromHtml(j[0].content.rendered) : [];
        })
        : Promise.resolve([]),
      get('study', siteUrl(S.studyFeed), true),
      get('calendar', siteUrl(S.calendarFeed), true, function (j) { return { events: (j && j.events || []).filter(function (e) { return e.featured; }) }; }),
      S.weather
        ? get('weather', 'https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,is_day&temperature_unit=fahrenheit' + place, true, F.weather)
        : Promise.resolve(null)
    ]).then(function (r) {
      data.events = r[0] || [];
      data.board = r[1] || {};
      data.hebcal = r[2] || [];
      data.pageSlides = r[3] || [];
      data.study = r[4];
      data.calendar = r[5];
      renderWeather(r[6]);
      renderShabbat();
      renderStudy();
      buildPages();
      checkRest();
    });
  }

  // Zmanim and the Hebrew date are for one day; fetch them again when the day (or, for the date, sunset) passes
  function refreshDay() {
    var day = today();
    if (day !== zmanimDay) {
      zmanimDay = day;
      get('zmanim', 'https://www.hebcal.com/zmanim?cfg=json' + place + '&date=' + F.isoDay(day), true, function (j) { return j.times; })
        .then(function (t) { data.zmanim = t; renderZmanim(); updateHebDate(); });
    }
    updateHebDate();
  }

  function updateHebDate() {
    var day = today(), sunset = data.zmanim && data.zmanim.sunset ? new Date(data.zmanim.sunset) : null;
    var after = sunset && F.dayOf(F.stampOf(sunset, TZ)) === day && now() >= sunset;
    var key = day + (after ? 'n' : '');
    if (key === hebKey) return;
    hebKey = key;
    get('hebdate', 'https://www.hebcal.com/converter?cfg=json&g2h=1&gy=' + day.slice(0, 4) + '&gm=' + +day.slice(4, 6) + '&gd=' + +day.slice(6, 8) + (after ? '&gs=on' : ''), true)
      .then(function (c) {
        data.hebDate = F.hebrewDates(c);
        data.hebRaw = c;
        buildPages(); // Hayom Yom changes with the Hebrew date, at sunset
        $('heb-en').textContent = data.hebDate ? data.hebDate.en : F.hebrewDate(now(), TZ);
        $('heb-he').textContent = data.hebDate ? data.hebDate.he : '';
      });
  }

  /* ---------- QR codes ---------- */

  function qr(text, cell) {
    if (!window.qrcode || !text) return '';
    var q;
    try {
      q = window.qrcode(0, 'M');
      q.addData(text);
      q.make();
    } catch (e) {
      return '';
    }
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<span class="qr"><svg width="' + n * cell + '" height="' + n * cell + '" viewBox="0 0 ' + n + ' ' + n +
      '" shape-rendering="crispEdges"><path d="' + d + '" fill="#1a0f07"/></svg></span>';
  }

  /* ---------- clock and dates ---------- */

  function tick() {
    var date = now(), t = clockOf(date).split(' ');
    $('hm').textContent = t[0];
    $('ampm').textContent = t[1];
    $('greg').textContent = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date);
    if (!$('heb-en').textContent) $('heb-en').textContent = F.hebrewDate(date, TZ);
    refreshDay();
    renderZmanim();
    checkRest();
    if (nowStamp().slice(9, 13) === S.reloadAt.replace(':', '') && Date.now() - startedAt > 3600000) location.reload();
    freshen();
  }

  // A TV's built-in browser can run low on memory after hours of slides and drop back to its home screen, so the
  // page reloads itself every settings.refreshHours, Shabbat and Yom Tov included: only on the home view (or the
  // still Shabbat screen, which comes straight back from the saved times, see the start), and only after checking
  // that the website answers, so a dropped connection can't leave the TV on an error page. If it can't reload yet,
  // it tries again on a later tick.
  var freshening = false;
  function freshen() {
    if (!S.refreshHours || freshening || inSpot || Date.now() - startedAt < S.refreshHours * 3600000) return;
    if (navigator.onLine === false) return;
    freshening = true;
    fetch(location.href, { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { if (r.ok && !inSpot) location.reload(); else freshening = false; })
      .catch(function () { freshening = false; });
  }

  /* ---------- this Shabbat ---------- */

  function isYomTov(p) { return p.holiday && F.weekdayOf(p.day) !== 6; }

  // Kabbalat Shabbat on Friday and Shabbat Services in the morning, from the events calendar
  function services(p) {
    var friday = F.dayOf(F.stampOf(p.candles, TZ)), out = [];
    (S.shabbatServices || []).forEach(function (title) {
      var t = title.toLowerCase();
      var e = data.events.filter(function (x) {
        var d = F.dayOf(x.start);
        return x.title.toLowerCase() === t && d >= friday && d <= p.day;
      })[0];
      if (e) out.push({ title: e.title, time: F.formatTime(e.start) });
    });
    return out;
  }

  function renderShabbat() {
    var p = F.currentOrNext(F.holyDays(data.hebcal, TZ), now()), card = $('shabbat');
    if (!p) {
      card.innerHTML = '<div><div class="kicker">Shabbat</div><div class="sh-title">Shabbat Shalom</div></div>';
      return;
    }
    var yt = isYomTov(p), day = today(), candleDay = F.dayOf(F.stampOf(p.candles, TZ)), endDay = F.dayOf(F.stampOf(p.havdalah, TZ));
    var lead = candleDay <= day ? (yt ? 'Yom Tov' : 'This Shabbat') : 'Coming up';
    var title = yt ? p.name : 'Shabbat ' + p.name;
    var svc = services(p).map(function (s) { return '<span class="sh-svc">' + esc(s.title) + '<b>' + esc(s.time) + '</b></span>'; }).join('');
    card.innerHTML =
      '<div style="min-width:0"><div class="kicker">' + esc(lead) + ' · ' + esc(dateOf(candleDay, { weekday: 'long', month: 'long', day: 'numeric' })) + '</div>' +
      '<div class="sh-title">' + esc(title) + '</div>' +
      '<div class="sh-sub">' + (p.hebrew ? '<span class="sh-he" dir="rtl" lang="he">' + esc(p.hebrew) + '</span>' : '') + svc + '</div></div>' +
      '<div class="sh-time"><div class="kicker">Candle lighting</div><div class="t">' + timeHtml(p.candles) + '</div>' +
      '<div class="d">' + esc(shortDate(candleDay)) + '</div><div class="in">' + esc(F.countdown(candleDay, day).replace(/^In/, 'in')) + '</div></div>' +
      '<div class="sh-line"></div>' +
      '<div class="sh-time"><div class="kicker">' + (yt ? 'Yom Tov ends' : 'Shabbat ends') + '</div><div class="t">' + timeHtml(p.havdalah) + '</div>' +
      '<div class="d">' + esc(shortDate(endDay)) + '</div><div class="in">&nbsp;</div></div>';
    // A long parsha or holiday name gets smaller type rather than being cut off
    var t = card.querySelector('.sh-title'), size = 62;
    while (t.scrollWidth > t.clientWidth && size > 40) t.style.fontSize = (size -= 2) + 'px';
  }

  /* ---------- zmanim and today's study ---------- */

  var zmanimShown = '';
  function renderZmanim() {
    var tiles = F.zmanimTiles(data.zmanim, now());
    var key = tiles.map(function (z) { return z.state; }).join() + zmanimDay;
    if (key === zmanimShown && tiles.length) return;
    zmanimShown = key;
    $('zmanim').innerHTML = tiles.map(function (z) {
      return '<div class="zman ' + z.state + '"><div class="he" dir="rtl" lang="he">' + esc(z.he) + '</div><div class="en">' + esc(z.en) +
        '</div><div class="t">' + timeHtml(z.at) + '</div></div>';
    }).join('');
  }

  /* ---------- the weather, between the clock and the dates ---------- */

  // Line drawings in the screen's gold, on a 48 × 48 grid
  var SUN = '<circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/>';
  var MOON = '<path d="M36 30.5A14 14 0 1 1 21.5 12a11 11 0 0 0 14.5 18.5z"/>';
  var CLOUD = '<path d="M14 38h21a8 8 0 0 0 .8-15.96A11 11 0 0 0 14.6 21.2 8.4 8.4 0 0 0 14 38z"/>';
  var HIGH_CLOUD = '<path d="M14 31h21a7.5 7.5 0 0 0 .8-14.96A10.5 10.5 0 0 0 14.6 14.8 8.1 8.1 0 0 0 14 31z"/>';
  var WEATHER_ICONS = {
    sun: SUN,
    moon: MOON,
    cloud: CLOUD,
    partly: '<circle cx="17" cy="17" r="6"/><path d="M17 4v3.5M4 17h3.5M7.8 7.8l2.5 2.5M26.2 7.8l-2.5 2.5M7.8 26.2l2.5-2.5"/>' +
      '<path class="fill" d="M18 40h18a7 7 0 0 0 .7-13.96A9.5 9.5 0 0 0 18.5 25.3 7.4 7.4 0 0 0 18 40z"/>',
    'partly-night': '<path d="M27 18.5A10 10 0 1 1 15.5 6a8 8 0 0 0 11.5 12.5z"/>' +
      '<path class="fill" d="M18 40h18a7 7 0 0 0 .7-13.96A9.5 9.5 0 0 0 18.5 25.3 7.4 7.4 0 0 0 18 40z"/>',
    fog: '<path d="M8 18h32M6 25h36M10 32h28M14 39h20"/>',
    rain: HIGH_CLOUD + '<path d="M17 36l-2 6M25 36l-2 6M33 36l-2 6"/>',
    snow: HIGH_CLOUD + '<path d="M16 37v.1M24 40v.1M32 37v.1M20 44v.1M28 44v.1" stroke-width="3.5"/>',
    storm: HIGH_CLOUD + '<path d="M26 32l-5 7h6l-4 7"/>'
  };

  function renderWeather(w) {
    var box = $('weather');
    if (!w || !WEATHER_ICONS[w.icon]) { box.innerHTML = ''; return; }
    box.title = w.text;
    box.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + WEATHER_ICONS[w.icon] + '</svg><span>' + w.temp + '°</span>';
  }

  function renderStudy() {
    var items = data.study && data.study.items || [];
    $('study-list').innerHTML = items.length
      ? items.map(function (s) { return '<div class="st"><span>' + esc(s.label) + '</span><b>' + esc(s.text) + '</b></div>'; }).join('')
      : '<p class="empty">Today’s study will appear here once the screen can reach jewishoakland.org.</p>';
  }

  /* ---------- the rotating card: upcoming events, then the Kiddush ---------- */

  function eventsPages() {
    var stamp = nowStamp(), day = today(), per = S.eventsPerPage;
    var list = F.upcoming(data.events, stamp, S.eventDays, S.hideFromList).slice(0, per * S.maxEventPages);
    if (!list.length) {
      return [{ title: 'Upcoming Events', html: '<p class="empty">' + (data.events.length
        ? 'Nothing else is on the calendar for the next two weeks.'
        : 'Events will appear here once the screen can reach jewishoakland.org.') + '</p>' }];
    }
    var out = [];
    for (var i = 0; i < list.length; i += per) {
      out.push({ title: 'Upcoming Events', html: list.slice(i, i + per).map(function (e) {
        var d = F.dayOf(e.start) < day ? day : F.dayOf(e.start); // a multi-day event already under way shows as today
        var when = e.allDay ? (F.multiDay(e) ? 'Until ' + F.shortDay(F.dayOf(e.end)) : 'All day') : F.formatTime(e.start);
        var live = !e.allDay && e.start <= stamp && stamp < e.end;
        var pill = live ? 'Now' : F.countdown(d, day);
        return '<div class="ev"><div class="date"><span>' + esc(dateOf(d, { weekday: 'short' }) + ' · ' + dateOf(d, { month: 'short' })) + '</span><b>' +
          +d.slice(6, 8) + '</b></div><div class="what"><b>' + esc(e.title) + '</b><small>' + esc(when) + '</small></div>' +
          '<span class="pill' + (d === day ? ' today' : '') + '">' + esc(pill) + '</span></div>';
      }).join('') });
    }
    return out;
  }

  function sponsorText(list) {
    return list.map(function (s) {
      return '<b>' + esc(s.name) + '</b>' + (s.dedication ? ' <em>· ' + esc(s.dedication) + '</em>' : '');
    }).join(' and ');
  }

  function kiddushPage() {
    var weeks = F.kiddushWeeks(data.hebcal, data.board, nowStamp(), 3), w = weeks[0];
    var next = weeks.slice(1).map(function (x) {
      return esc(shortDate(x.day)) + ' · ' + (x.sponsors.length ? sponsorText(x.sponsors) : '<b>Open</b>');
    }).join('<br>');
    return {
      title: 'Kiddush',
      html: '<div class="kid"><div><div class="k-week">This week · ' + esc(shortDate(w.day)) + ' · ' + esc(w.name) + '</div>' +
        (w.sponsors.length
          ? '<div class="k-who">Sponsored by ' + sponsorText(w.sponsors) + '</div>'
          : '<div class="k-open">Open for sponsorship</div><div class="k-who" style="font-size:24px;color:var(--muted)">Dedicate it in honor or in memory of someone dear.</div>') +
        (next ? '<div class="k-next">' + next + '</div>' : '') + '</div>' +
        '<div class="k-qr">' + qr(S.kiddushPage, 4) + '<p>Scan to sponsor</p></div></div>'
    };
  }

  // Hayom Yom for today's Hebrew date, from the table in settings.hayomYomFeed. Its text is longer, so its page
  // stays up for hayomYomSeconds (longer for a long entry, up to 75 seconds); the type gets smaller if it doesn't
  // fit, and the few entries that still don't fit scroll slowly while the page is up.
  function hayomYomPage() {
    var h = F.hayomYom(data.hayomYom, data.hebRaw);
    if (!h || !data.hebDate) return null;
    return {
      title: 'Hayom Yom · ' + data.hebDate.en.replace(/, \d+$/, ''),
      html: '<div class="hy"><div class="hy-text"><div class="hy-roll">' + h.text.split(/\n\s*\n/).map(function (para) { return '<p>' + esc(para) + '</p>'; }).join('') + '</div></div>' +
        (h.source ? '<div class="hy-src">' + esc(h.source) + '</div>' : '') + '</div>',
      seconds: Math.min(75, Math.max(S.hayomYomSeconds, Math.round(h.text.length / 18))),
      fit: '.hy-text'
    };
  }

  function buildPages() {
    pages = eventsPages();
    var hy = hayomYomPage();
    if (hy) pages.push(hy);
    pages.push(kiddushPage());
    if (page >= pages.length) page = 0;
    showPage(page, true);
  }

  function showPage(i, instant) {
    var p = pages[i];
    if (!p) return;
    $('rot-title').textContent = p.title;
    $('rot-dots').innerHTML = pages.length > 1 ? pages.map(function (x, k) { return '<i' + (k === i ? ' class="on"' : '') + '></i>'; }).join('') : '';
    var body = $('rot-body'), el = document.createElement('div');
    el.className = 'page';
    el.innerHTML = p.html;
    Array.prototype.forEach.call(body.children, function (old) {
      old.classList.remove('in');
      setTimeout(function () { old.parentNode && old.parentNode.removeChild(old); }, instant ? 0 : 650);
    });
    body.appendChild(el);
    if (p.fit) {
      var box = el.querySelector(p.fit), size = 26;
      while (box && box.scrollHeight > box.clientHeight && size > 20) box.style.fontSize = (size -= 1) + 'px';
      var over = box ? box.scrollHeight - box.clientHeight : 0, roll = box && box.firstChild;
      if (over > 0 && roll && !resting) {
        // still too long: after a few seconds, scroll the rest into view, finishing just before the page turns
        var secs = Math.max(4, (p.seconds || S.rotateSeconds) - 9);
        roll.style.transition = 'transform ' + secs + 's linear 5s';
        setTimeout(function () { roll.style.transform = 'translateY(-' + over + 'px)'; }, 50);
      }
    }
    setTimeout(function () { el.classList.add('in'); }, instant ? 0 : 400);
  }

  function nextPage() {
    clearTimeout(pageTimer);
    if (!inSpot && !resting && pages.length > 1) {
      page = (page + 1) % pages.length;
      showPage(page);
    }
    pageTimer = setTimeout(nextPage, ((pages[page] && pages[page].seconds) || S.rotateSeconds) * 1000);
  }

  /* ---------- switching between the home view and the slides ---------- */

  function goHome() {
    inSpot = false;
    clearTimeout(timer);
    showing++;
    $('spot').classList.add('away');
    setTimeout(function () {
      if (inSpot || !current) return;
      stopMedia(current);
      current.parentNode && current.parentNode.removeChild(current);
      current = null;
    }, 800);
    progress(0);
    clearTimeout(homeTimer);
    homeTimer = setTimeout(goSpot, S.homeSeconds * 1000);
  }

  function goSpot() {
    clearTimeout(homeTimer);
    if (resting) return;
    buildPlaylistIfDone();
    if (!playlist.length) { homeTimer = setTimeout(goSpot, S.homeSeconds * 1000); return; }
    inSpot = true;
    failures = 0;
    spotLeft = S.slidesPerTurn;
    $('spot').classList.remove('away');
    nextSlide();
  }

  /* ---------- Shabbat and Yom Tov ---------- */

  function checkRest() {
    var p = null;
    if (S.shabbat === 'static') {
      var date = now();
      p = F.holyDays(data.hebcal, TZ).filter(function (x) { return x.start <= date && date < x.end; })[0] || null;
    }
    if (!!p === resting) return;
    resting = !!p;
    if (resting) {
      clearTimeout(homeTimer);
      goHome();
      clearTimeout(homeTimer);
      renderRest(p);
      $('rest').hidden = false;
      $('screen').classList.add('still'); // nothing moves on Shabbat
    } else {
      $('rest').hidden = true;
      $('screen').classList.remove('still');
      renderShabbat();
      goHome();
    }
  }

  function renderRest(p) {
    var yt = isYomTov(p), w = F.kiddushWeeks(data.hebcal, data.board, nowStamp(), 1)[0];
    var kid = !yt && w.sponsors.length ? '<p class="kid-line">Kiddush is sponsored by ' + sponsorText(w.sponsors) + '</p>' : '';
    $('rest').innerHTML = '<div class="he">' + (yt ? 'חג שמח' : 'שבת שלום') + '</div>' +
      '<h1>' + (yt ? 'Good Yom Tov' : 'Shabbat Shalom') + '</h1>' +
      '<h2>' + esc(yt ? p.name : 'Shabbat ' + p.name) + '</h2>' +
      '<div class="times"><div><span>Candle lighting</span><b>' + esc(dateOf(F.dayOf(F.stampOf(p.candles, TZ)), { weekday: 'short' })) + ' ' + clockOf(p.candles) + '</b></div>' +
      '<div><span>' + (yt ? 'Yom Tov ends' : 'Shabbat ends') + '</span><b>' + esc(dateOf(p.day, { weekday: 'short' })) + ' ' + clockOf(p.havdalah) + '</b></div></div>' +
      kid + '<div class="foot-rest">' + esc(S.org.name) + '</div>';
  }

  /* ---------- slides ---------- */

  // Flyers of the featured upcoming events from the site's calendar, between any slides of your own.
  // If the calendar can't be read, slides are made from the events feed instead.
  function buildPlaylist() {
    var own = data.pageSlides.concat(S.slides || []), stamp = nowStamp();
    var made = F.calendarFlyers(data.calendar, stamp, S.eventSlides.days, S.eventSlides.max).map(function (e) { return { type: 'flyer', event: e }; });
    if (!made.length) {
      F.featured(data.events, stamp, {
        days: S.eventSlides.days, max: S.eventSlides.max, maxRepeats: S.eventSlides.maxRepeats, hide: S.hideFromList
      }).forEach(function (e) { made.push({ type: 'event', event: e }); });
    }
    if (S.kiddushSlide) made.splice(Math.min(1, made.length), 0, { type: 'kiddush' });
    playlist = F.interleave(own, made, S.generatedEvery);
  }

  function buildPlaylistIfDone() {
    if (index >= playlist.length || !playlist.length) {
      buildPlaylist();
      index = 0;
    }
  }

  function progress(seconds) {
    var bar = $('progress');
    bar.style.transition = 'none';
    bar.style.width = '0';
    void bar.offsetWidth;
    if (seconds) {
      bar.style.transition = 'width ' + seconds + 's linear';
      bar.style.width = '100%';
    }
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = resolve;
      img.onerror = reject;
      setTimeout(reject, 15000);
      img.src = src;
    });
  }

  var youTube = null;
  function loadYouTube() {
    if (!youTube) {
      youTube = new Promise(function (resolve, reject) {
        if (window.YT && window.YT.Player) return resolve();
        window.onYouTubeIframeAPIReady = resolve;
        var s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = reject;
        document.head.appendChild(s);
        setTimeout(reject, 15000);
      }).catch(function (e) { youTube = null; throw e; });
    }
    return youTube;
  }

  function stopMedia(el) {
    var v = el.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    if (el.player) try { el.player.destroy(); } catch (e) { /* already gone */ }
  }

  function bg(src) { return 'background-image:url(&quot;' + esc(src) + '&quot;)'; }

  function eventHtml(e, pic) {
    var when = F.whenText(e, today());
    var scan = e.url ? '<div class="scan">' + qr(e.url, pic ? 4 : 7) + '<div><b>Scan for details</b>and to register</div></div>' : '';
    var where = e.location ? (/3014 Lakeshore/i.test(e.location) ? 'At the Chabad Center, 3014 Lakeshore Ave' : e.location) : '';
    return (pic ? '<div class="pic"><div class="blur" style="' + bg(e.image) + '"></div><img src="' + esc(e.image) + '" alt=""></div>' : '') +
      '<div class="info"><div class="kicker">' + (e.start <= nowStamp() ? 'Happening now' : 'Coming up') + '</div><h1>' + esc(e.title) + '</h1><div class="when">' + esc(when) + '</div>' +
      (where ? '<div class="where">' + esc(where) + '</div>' : '') +
      (e.description ? '<p class="about">' + esc(e.description) + '</p>' : '') +
      (pic ? scan : '') + '</div>' + (pic ? '' : '<div class="side">' + scan + '</div>');
  }

  // The flyer filling the screen, and a bar below it: the event's name, its date and how soon, and a QR code
  function flyerHtml(e, src) {
    var day = today(), d = F.dayOf(e.start) < day ? day : F.dayOf(e.start), live = e.start <= nowStamp();
    var date = F.multiDay(e) ? F.shortDay(F.dayOf(e.start)) + ' – ' + F.shortDay(F.dayOf(e.end)) : dateOf(d, { weekday: 'long', month: 'long', day: 'numeric' });
    return '<div class="flyer-pic"><div class="blur" style="' + bg(src) + '"></div><img src="' + esc(src) + '" alt=""></div>' +
      '<div class="flyer-bar"><div><div class="kicker">' + (live ? 'Happening now' : 'Coming up') + '</div><div class="f-title">' + esc(e.title) + '</div></div>' +
      '<div class="f-when"><div class="f-date">' + esc(date) + '</div>' + (e.allDay ? '' : '<div class="f-time">' + esc(F.formatTime(e.start)) + '</div>') +
      (live ? '' : '<span class="pill' + (d === day ? ' today' : '') + '">' + esc(F.countdown(d, day)) + '</span>') + '</div>' +
      (e.url ? '<div class="f-qr">' + qr(e.url, 4) + '<p>' + (e.register ? 'Scan to register' : 'Scan for details') + '</p></div>' : '') + '</div>';
  }

  function kiddushSlideHtml() {
    var weeks = F.kiddushWeeks(data.hebcal, data.board, nowStamp(), 4);
    return '<div><div class="kicker">Kiddush board</div><h1>Sponsor a Kiddush</h1>' +
      '<p class="lead">In honor or in loving memory of someone dear, or for a birthday, anniversary, yahrzeit or simcha.</p>' +
      '<div class="weeks">' + weeks.map(function (w) {
        return '<div class="week"><div class="d">' + esc(shortDate(w.day)) + '</div><div class="who">' + esc(w.name) + ' · ' +
          (w.sponsors.length ? sponsorText(w.sponsors) : '<span class="open">Open for sponsorship</span>') + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="side">' + qr(S.kiddushPage, 8) + '<p>Scan to sponsor</p><small>' + esc(S.kiddushShort) + '</small></div>';
  }

  // Build the slide off screen, wait until it can show, then fade it in over the last one
  function show(slide) {
    var token = ++showing, el = document.createElement('div'), seconds = slide.seconds || S.secondsPerSlide, ready;
    var done = function () { if (token === showing) nextSlide(); };
    el.className = 'slide';

    if (slide.type === 'image') {
      ready = loadImage(slide.src).then(function () {
        el.innerHTML = '<div class="blur" style="' + bg(slide.src) + '"></div><img class="fit" src="' + esc(slide.src) + '" alt="">';
      });
    } else if (slide.type === 'text') {
      el.className += ' text-slide';
      el.innerHTML = '<div class="copy"><h1>' + esc(slide.title) + '</h1>' + (slide.text ? '<p>' + esc(slide.text) + '</p>' : '') + '</div>';
      ready = slide.background ? loadImage(slide.background).then(function () { el.setAttribute('style', bg(slide.background).replace(/&quot;/g, '"')); }, noop) : Promise.resolve();
    } else if (slide.type === 'event') {
      var e = slide.event;
      ready = (e.image ? loadImage(e.image).then(function () { return true; }, function () { return false; }) : Promise.resolve(false)).then(function (pic) {
        el.className += ' event-slide' + (pic ? '' : ' no-image');
        el.innerHTML = eventHtml(e, pic);
      });
    } else if (slide.type === 'flyer') {
      var fe = slide.event;
      ready = loadImage(fe.image).then(function () { return fe.image; }, function () {
        return fe.smallImage && fe.smallImage !== fe.image ? loadImage(fe.smallImage).then(function () { return fe.smallImage; }, function () { return ''; }) : '';
      }).then(function (src) {
        el.className += src ? ' flyer-slide' : ' event-slide no-image';
        el.innerHTML = src ? flyerHtml(fe, src) : eventHtml(fe, false);
      });
    } else if (slide.type === 'kiddush') {
      el.className += ' kiddush-slide';
      el.innerHTML = kiddushSlideHtml();
      ready = Promise.resolve();
    } else if (slide.type === 'video') {
      var v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.onended = done;
      v.src = slide.src;
      el.appendChild(v);
      seconds = null;
      ready = new Promise(function (resolve, reject) {
        v.oncanplay = resolve;
        v.onerror = reject;
        setTimeout(reject, 20000);
      }).then(function () { return v.play(); }).then(function () {
        if (isFinite(v.duration)) seconds = Math.min(v.duration, S.maxVideoMinutes * 60);
      });
    } else if (slide.type === 'youtube') {
      el.className += ' youtube';
      var holder = document.createElement('div');
      el.appendChild(holder);
      seconds = null;
      ready = loadYouTube().then(function () {
        return new Promise(function (resolve, reject) {
          el.player = new window.YT.Player(holder, {
            videoId: slide.id, width: '100%', height: '100%',
            playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, origin: location.origin },
            events: {
              onReady: function (ev) { ev.target.mute(); ev.target.playVideo(); },
              onStateChange: function (ev) {
                if (ev.data === window.YT.PlayerState.PLAYING) {
                  var d = ev.target.getDuration();
                  if (d && !seconds) seconds = Math.min(d, S.maxVideoMinutes * 60);
                  resolve();
                }
                if (ev.data === window.YT.PlayerState.ENDED) done();
              },
              onError: reject
            }
          });
          setTimeout(reject, 25000);
        });
      });
    } else if (slide.type === 'page') {
      var f = document.createElement('iframe');
      f.src = slide.src;
      f.setAttribute('allow', 'autoplay');
      el.appendChild(f);
      ready = new Promise(function (resolve) { f.onload = resolve; setTimeout(resolve, 10000); });
    } else {
      ready = Promise.reject(new Error('Unknown slide type ' + slide.type));
    }

    $('stage').appendChild(el);
    ready.then(function () {
      if (token !== showing) { stopMedia(el); el.parentNode && el.parentNode.removeChild(el); return; }
      failures = 0;
      // Fade the last slide out, then this one in, so two slides' text never overlaps
      var old = current;
      current = el;
      if (old) {
        old.classList.remove('in');
        setTimeout(function () { stopMedia(old); old.parentNode && old.parentNode.removeChild(old); }, 900);
      }
      setTimeout(function () { el.classList.add('in'); }, old ? 500 : 0);
      progress(seconds);
      timer = setTimeout(done, (seconds || S.maxVideoMinutes * 60) * 1000);
    }).catch(function () {
      stopMedia(el);
      if (el.parentNode) el.parentNode.removeChild(el);
      failures++;
      // Skip a slide that won't load; if nothing loads (no internet), go back to the home view
      if (token !== showing) return;
      if (failures >= playlist.length) goHome();
      else timer = setTimeout(done, 300);
    });
  }

  function nextSlide() {
    clearTimeout(timer);
    if (resting || !inSpot) return;
    if (spotLeft-- <= 0) { goHome(); return; }
    buildPlaylistIfDone();
    if (!playlist.length) { goHome(); return; }
    show(playlist[index++]);
  }

  /* ---------- start ---------- */

  $('spot').classList.add('away');
  // After a reload on Shabbat or Yom Tov, show the still screen at once from the last saved times, so the clock and
  // sparks never flash up while the feeds load
  data.hebcal = recall('hebcal') || [];
  data.board = recall('board') || {};
  checkRest();
  tick();
  setInterval(tick, 5000);
  setInterval(refresh, S.refreshMinutes * 60000);
  setInterval(function () { renderShabbat(); buildPages(); }, 5 * 60000);
  pageTimer = setTimeout(nextPage, S.rotateSeconds * 1000);
  refresh().then(function () { if (!resting) goHome(); });
  // The Hayom Yom table is for the whole year, so it is fetched once (the page reloads each night)
  get('hayomyom', siteUrl(S.hayomYomFeed), true).then(function (t) { data.hayomYom = t; buildPages(); });
})();
