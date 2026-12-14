#!/bin/sh
set -eu

export NODE_ENV=production
: "${DATABASE_URL:?Set DATABASE_URL before starting production}"

node --input-type=module <<'JS'
if (!process.env.APP_URL) process.exit(0);
let valid = false;
try {
  const url = new URL(process.env.APP_URL);
  valid = url.protocol === "https:" && !url.username && !url.password &&
    url.pathname === "/" && !url.search && !url.hash;
} catch {}
if (!valid) {
  console.error("APP_URL must be a public HTTPS origin without a path, query, or credentials.");
  process.exit(1);
}
JS

npm run db:migrate
npm run db:bootstrap
if [ -f server.js ]; then
  exec env HOSTNAME=0.0.0.0 node server.js
fi
exec ./node_modules/.bin/next start --hostname 0.0.0.0 --port "${PORT:-3210}"
