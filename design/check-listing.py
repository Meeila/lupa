#!/usr/bin/env python3
"""Check every listing field against App Store Connect's character limits.

Run: python3 design/check-listing.py

Reads app-store-listing.md, finds each "### <Field> (limit N)" heading and the
fenced block under it, and compares. The limit lives in the heading so adding
a localization needs no change here. Apple truncates some fields silently and
rejects others, so this is cheaper than finding out in the web form.
"""
import pathlib
import re
import sys

src = pathlib.Path(__file__).with_name("app-store-listing.md").read_text()

# "# Polish (primary)" / "# English (localization)" group the fields below them.
blocks = re.findall(
    r"^# (?!#)(.+?)$|^### (.+?) \(limit (\d+)\)\s*\n```\n(.*?)\n```",
    src,
    re.S | re.M,
)

locale = "(none)"
failures = 0
checked = 0
for group, field, limit, body in blocks:
    if group:
        locale = group.strip()
        print(f"\n{locale}")
        continue
    limit, n = int(limit), len(body)
    checked += 1
    if n > limit:
        failures += 1
    print(f"  [{'ok ' if n <= limit else 'OVER'}] {field:<28} {n:>5} / {limit}")

if not checked:
    print("no fields found — has the file's heading format changed?")
    sys.exit(1)
print(f"\n{checked} fields checked, {failures} over limit")
sys.exit(1 if failures else 0)
