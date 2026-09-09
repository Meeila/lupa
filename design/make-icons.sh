#!/usr/bin/env bash
# Regenerates every launcher/splash asset from one bone mark, so the set can
# never drift apart. Run from the repo root: bash design/make-icons.sh
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=assets/images
BRAND="#fd4900"
CREAM="#fff4de"

# The mark, parameterised by fill and by how much of the frame it fills.
# scale 1.0 = the bone as drawn in a 1024 box; Android adaptive icons need it
# smaller so it survives the system's circular/squircle mask (66% safe zone).
mark() { # $1=fill  $2=scale
  cat <<EOF
  <g transform="translate(512,512) scale($2) translate(-512,-512) rotate(-18 512 512)" fill="$1">
    <path d="M 355,445 Q 512,495 669,445 L 669,579 Q 512,529 355,579 Z"/>
    <circle cx="355" cy="445" r="100"/><circle cx="355" cy="579" r="100"/>
    <circle cx="669" cy="445" r="100"/><circle cx="669" cy="579" r="100"/>
  </g>
EOF
}

svg() { # $1=bg ("none" for transparent)  $2=fill  $3=scale
  echo '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">'
  [ "$1" = "none" ] || echo "  <rect width=\"1024\" height=\"1024\" fill=\"$1\"/>"
  mark "$2" "$3"
  echo '</svg>'
}

render() { # $1=svgfile $2=png $3=size
  rsvg-convert -w "$3" -h "$3" "$1" -o "$2"
}

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

# iOS app icon: opaque, no alpha, no pre-rounded corners — Apple masks it.
svg "$BRAND" "$CREAM" 1.15 > "$TMP/icon.svg"
render "$TMP/icon.svg" "$OUT/icon.png" 1024

# Splash: transparent, brand-coloured, shown on the app's own background.
svg none "$BRAND" 1.15 > "$TMP/splash.svg"
render "$TMP/splash.svg" "$OUT/splash-icon.png" 1024

# Web favicon.
render "$TMP/icon.svg" "$OUT/favicon.png" 48

# Android adaptive: foreground inside the safe zone, flat colour behind.
svg none "$CREAM" 0.62 > "$TMP/fg.svg"
render "$TMP/fg.svg" "$OUT/android-icon-foreground.png" 512
svg "$BRAND" "$BRAND" 0 > "$TMP/bg.svg"
render "$TMP/bg.svg" "$OUT/android-icon-background.png" 512
svg none "#ffffff" 0.62 > "$TMP/mono.svg"
render "$TMP/mono.svg" "$OUT/android-icon-monochrome.png" 432

echo "regenerated:"
for f in icon splash-icon favicon android-icon-foreground android-icon-background android-icon-monochrome; do
  printf '  %-28s %s\n' "$f.png" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$OUT/$f.png" | tail -3 | tr -d ' \n' | sed 's/pixelWidth:/w=/;s/pixelHeight:/ h=/;s/hasAlpha:/ alpha=/')"
done
