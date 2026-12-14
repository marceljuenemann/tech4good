// Fetches our Luma calendar's public iCal feed and writes its events (past and upcoming) to
// src/data/events.json, which the meetup card on the homepage reads.
//
//   node scripts/fetch-events.mjs              fetch and overwrite (runs before every build)
//   node scripts/fetch-events.mjs --if-missing only fetch if the file doesn't exist (runs before dev)
//
// If the fetch fails: in CI (CI env var set) the script exits with an error, so a
// broken feed fails the deploy instead of publishing "no meetup scheduled".
// Locally it keeps the existing file (or writes an empty list) and carries on.

import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';

// Public iCal feed of https://luma.com/tech-for-good (no API key needed).
const FEED_URL = 'https://api.lu.ma/ics/get?entity=calendar&id=cal-ezovQpEyDDItGWN';
const OUT_FILE = new URL('../src/data/events.json', import.meta.url);

if (process.argv.includes('--if-missing') && existsSync(OUT_FILE)) {
  process.exit(0);
}

try {
  const res = await fetch(FEED_URL, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  // Past events are kept too: the card shows the last meetup when none is scheduled.
  const events = parseEvents(await res.text()).sort((a, b) => a.start.localeCompare(b.start));
  await write({ fetchedAt: new Date().toISOString(), events });
  console.log(`fetch-events: ${events.length} event(s) written to src/data/events.json`);
} catch (err) {
  console.error(`fetch-events: could not load the Luma feed: ${err.message}`);
  if (process.env.CI) process.exit(1);
  if (!existsSync(OUT_FILE)) await write({ fetchedAt: null, events: [] });
  console.error('fetch-events: continuing with the existing (or an empty) events.json');
}

async function write(data) {
  await writeFile(OUT_FILE, JSON.stringify(data, null, 2) + '\n');
}

/** Minimal iCal parser: just enough for Luma's feed. Throws on anything unexpected. */
function parseEvents(ics) {
  // Unfold continuation lines (RFC 5545 §3.1), then split into lines.
  const lines = ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let props = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') props = {};
    else if (line === 'END:VEVENT') {
      if (props.STATUS !== 'CANCELLED') events.push(toEvent(props));
      props = null;
    } else if (props) {
      const colon = line.indexOf(':');
      if (colon === -1) continue;
      const name = line.slice(0, colon).split(';')[0].toUpperCase();
      props[name] = unescape(line.slice(colon + 1));
    }
  }
  if (!ics.includes('BEGIN:VCALENDAR')) throw new Error('response is not an iCal feed');
  return events;
}

function toEvent(p) {
  if (!p.SUMMARY || !p.DTSTART) throw new Error(`event without title or start: ${JSON.stringify(p)}`);
  const start = parseUtc(p.DTSTART);
  // Luma puts the event page in the description: "Get up-to-date information at: https://luma.com/abc123"
  const url = p.URL ?? p.DESCRIPTION?.match(/https:\/\/(?:luma\.com|lu\.ma)\/[\w-]+/)?.[0] ?? null;
  // LOCATION is "Venue, street, city, postcode, country", or a URL for online events.
  const location = p.LOCATION?.trim() || null;
  const venue = location && !/^https?:/.test(location) ? location.split(',')[0].trim() : null;
  return {
    name: p.SUMMARY.trim(),
    start,
    end: p.DTEND ? parseUtc(p.DTEND) : start,
    venue,
    address: venue ? location : null,
    url,
  };
}

/** Luma sends times in UTC, e.g. 20261214T183000Z. Refuse anything else rather than guess. */
function parseUtc(value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if (!m) throw new Error(`unsupported date format: ${value}`);
  const [, y, mo, d, h, mi, s] = m;
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)).toISOString();
}

function unescape(text) {
  return text.replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}
