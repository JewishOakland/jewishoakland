#!/usr/bin/env python3
"""Keep the Chabad Oakland TV screen on the Vizio (or any TV with Chromecast built in).

A Chromecast can't start an app by itself after the TV restarts or loses power, so something on the center's Wi-Fi
has to ask it to. Run this on a computer (or an old Android phone, with Termux) that stays on at the center. Once a
minute it checks the TV, and when the TV is on and showing nothing else, it opens the screen in the free DashCast app,
just as the button on jewishoakland.org/tv/cast.html does.

It leaves the TV alone when someone is casting something else (YouTube, slides from a laptop), and by default it
doesn't wake a TV that is switched off (see --wake).

    pip install pychromecast
    python3 keep-screen-on.py --tv "Living Room TV"
    python3 keep-screen-on.py --list            # show the names of the TVs it can see
"""
import argparse
import logging
import re
import time
from datetime import datetime

import pychromecast
from pychromecast.controllers.dashcast import DashCastController

SCREEN_URL = "https://www.jewishoakland.org/tv/?cast=1"
DASHCAST_APP_ID = "84912283"  # the same app as cast.html (settings.js dashCast.appId)
IDLE_APP_IDS = {None, "", "E8C28D3C"}  # nothing running, or the Chromecast's own backdrop

log = logging.getLogger("keep-screen-on")


def in_hours(spec, now):
    """'6-23' means from 6:00 up to 23:59; '' means always."""
    if not spec:
        return True
    start, end = (int(x) for x in re.fullmatch(r"(\d{1,2})-(\d{1,2})", spec).groups())
    return start <= now.hour <= end if start <= end else (now.hour >= start or now.hour <= end)


def find_tv(name, timeout=20):
    casts, browser = pychromecast.get_listed_chromecasts(friendly_names=[name], discovery_timeout=timeout)
    browser.stop_discovery()
    if not casts:
        return None
    tv = casts[0]
    tv.wait(timeout=timeout)
    return tv


def check(tv, args):
    if not tv.socket_client.is_connected:
        raise ConnectionError("lost touch with the TV")
    status = tv.status
    app = tv.app_id
    if app == DASHCAST_APP_ID:
        return "showing the screen"
    if app not in IDLE_APP_IDS and not args.take_over:
        return "busy with another app (%s), leaving it alone" % (tv.app_display_name or app)
    if status is not None and status.is_stand_by and not args.wake:
        return "switched off, not waking it"
    if not in_hours(args.hours, datetime.now()):
        return "outside the hours %s" % args.hours
    dash = getattr(tv, "_dashcast", None)
    if dash is None:
        dash = tv._dashcast = DashCastController()
        tv.register_handler(dash)
    dash.load_url(SCREEN_URL, force=False, reload_seconds=args.reload_hours * 3600)
    return "opened the screen"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--tv", help="the TV's name, as shown in the Google Home app or with --list")
    p.add_argument("--list", action="store_true", help="list the TVs and speakers it can see, then stop")
    p.add_argument("--every", type=int, default=60, help="seconds between checks (default 60)")
    p.add_argument("--hours", default="", help="only open the screen between these hours, e.g. 6-23 (default: always)")
    p.add_argument("--wake", action="store_true", help="also switch the TV on when it is off")
    p.add_argument("--take-over", action="store_true", help="replace whatever else is being cast")
    p.add_argument("--reload-hours", type=float, default=0, help="have DashCast reload the page this often (default never)")
    p.add_argument("--once", action="store_true", help="check once and stop (for a scheduled task)")
    args = p.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%Y-%m-%d %H:%M")

    if args.list:
        casts, browser = pychromecast.get_chromecasts(timeout=10)
        browser.stop_discovery()
        for c in casts:
            print(c.cast_info.friendly_name, "-", c.cast_info.model_name)
        return
    if not args.tv:
        p.error("give the TV's name with --tv (see --list)")

    tv = None
    while True:
        try:
            if tv is None:
                tv = find_tv(args.tv)
                if tv is None:
                    log.info("%s not found on the network", args.tv)
            if tv is not None:
                log.info("%s: %s", args.tv, check(tv, args))
        except Exception as e:  # the TV went away mid-check: find it again next time
            log.info("%s: %s, will look for it again", args.tv, e)
            try:
                tv.disconnect(timeout=5)
            except Exception:
                pass
            tv = None
        if args.once:
            break
        time.sleep(args.every)


if __name__ == "__main__":
    main()
