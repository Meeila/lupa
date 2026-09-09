#!/usr/bin/env python3
"""Check the listing copy against App Store Connect's character limits.

Run: python3 design/check-listing.py
Apple truncates silently in some fields and rejects in others, so this is
cheaper than finding out in the web form.
"""
import re
import sys
import pathlib

LIMITS = {
    "Name": 30,
    "Subtitle": 30,
    "Promotional text": 170,
    "Keywords": 100,
    "Description": 4000,
    "What's New in This Version": 4000,
}

src = pathlib.Path(__file__).with_name("app-store-listing.md").read_text()
ok = True
for field, limit in LIMITS.items():
    m = re.search(
        r"^## " + re.escape(field) + r"[^\n]*\n(?:>[^\n]*\n|\n)*```\n(.*?)\n```",
        src,
        re.S | re.M,
    )
    if not m:
        print(f"  {field:<28} NOT FOUND in listing file")
        ok = False
        continue
    n = len(m.group(1))
    flag = "ok " if n <= limit else "OVER"
    if n > limit:
        ok = False
    print(f"  [{flag}] {field:<28} {n:>5} / {limit}")

sys.exit(0 if ok else 1)
