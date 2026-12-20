#!/bin/sh
# Cloudflare Pages build: copy only the files the website needs into dist/.
# Notes, migrations and tests stay out of the published site.
set -e
rm -rf dist && mkdir dist
for f in index.html config.js supabase.js 591.supabase.js icon.svg icon-192.png icon-512.png apple-touch-icon.png manifest.webmanifest login.jpg terms.js portal.js portal.css _headers; do
  [ -f "$f" ] && cp "$f" dist/
done
[ -d img ] && cp -r img dist/
echo "Built dist/ with: $(ls dist | tr '\n' ' ')"
