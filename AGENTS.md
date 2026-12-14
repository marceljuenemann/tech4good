# AGENTS.md — Tech for Good Community London website

Guidance for AI coding agents (and humans) working in this repo.

## What this is

A simple, fast, mostly static website for a volunteer-run London community. Its jobs, in priority order:

1. Send people to our events on Luma (`https://luma.com/tech-for-good`).
2. Route visitors through "How can we help?" to resources and the right people.
3. Make our resource directory browsable.
4. Grow the community (WhatsApp, newsletter, LinkedIn) and take donations (Open Collective).

**Status:** first front-end version built in `website/` (seven pages, no backend yet). The design is a first draft, and more changes are expected.

Commands (run in `website/`): `npm run dev` (local server), `npm run build` (output in `website/dist/`), `npm run check` (type check), `npm run events` (refresh the Luma events).

## Design references

- `design.html` is the exported design canvas: a self-unpacking bundle of eight page mockups (Home, Careers, Build, Funding, Community, Contact, Resources, About). Open it in a browser to view it. The About page was dropped (2026-12-14): its story is the homepage's "About us" section (`/#about`), and the header has no About link.
- `DESIGN_BRIEF.md` has the full page list, visual system, behaviours and placeholders.
- The mockups are **references, not code**. Match their layout, copy and styling, but don't port the `sc-for` / `DCLogic` templating; build the pages properly in the stack below.
- Keep the design easy to change: colours, type and spacing go in CSS custom properties, and each page section is its own component. The logo appears through a single component, so it can be swapped later.

## Decisions made

| Topic | Decision |
|---|---|
| Rendering | Static multi-page site. No SPA and no client-side routing. Optional cross-document view transitions in CSS. |
| Generator | **Astro**, outputting plain HTML. Ship JavaScript only where needed: hero carousel, header that shrinks on scroll, resource search. These are small standalone scripts, not framework islands. |
| Hosting | **GitHub Pages**, built and deployed by **GitHub Actions**. Domain: **techforgood.london** (decided 2026-12-14). |
| Scheduled rebuild | A GitHub Actions schedule (daily) rebuilds and redeploys with no commit, so the next-meetup card stays current. Also allow manual runs (`workflow_dispatch`). |
| Resource data | **`London.md` (repo root) is the single source of truth**: plain Markdown, rendered as the resources page and easy to edit through GitHub pull requests. It stays in the root because it's linked from elsewhere on GitHub. Changed from a YAML plan (2026-12-09): a plain list reads better than cards, and Markdown keeps the flexibility (intros, callouts, nesting, inline HTML). |
| Events | Next-meetup card generated **at build time from Luma's public iCal feed**. No Luma API (it needs a paid plan). |
| Forms | Sent **in the background with JavaScript** (`fetch`, cross-origin with CORS) to a **small PHP script on Marcel's existing web host**, which emails Marcel. The form card then shows a "sent" message in place, or an error, without leaving the page (decided 2026-12-09, instead of a page redirect). Without JavaScript the form still posts to the same endpoint as a normal page load. |
| Spam | Hidden spam-trap (honeypot) field on every form. Add Cloudflare Turnstile only if spam gets through. |
| Newsletter | The provider's **public embedded-form signup address**, posted to directly from HTML. No API key in the site. The provider handles double opt-in. Our own mailing list, **not Luma's newsletters**: we own the list and the consent, and Luma's weekly send limit is kept for event invites. Provider not chosen yet (e.g. Buttondown, Mailchimp, Brevo). **Until then** (decided 2026-12-14) the homepage signup is a normal `FormShell` form (`newsletter`) that emails Marcel, who adds people by hand. |
| Fonts | **Self-hosted** (e.g. Fontsource): Quicksand 600/700 and Inter 400–700. No Google Fonts CDN, for privacy and speed. |
| Analytics | **Umami Cloud** (free Hobby plan, EU region; decided 2026-12-14): open source, cookie-free and stores nothing on the device, so no consent banner. Chosen over Plausible (paid) and GoatCounter (basic). Counts page views, outbound link clicks and sent forms. Ad blockers hide some visitors. |
| Form handling | Marcel answers every form himself for now. Don't build routing, queues or a CRM; optimise only if volume grows. |

## Layout

```
website/                     # the Astro site
  src/
    config.ts                # links, placeholders (marked TODO), form endpoint, analytics, url() helper
    assets/                  # logo, wordmark logo, carousel photos (optimised at build time)
    components/              # Logo, Header, Footer, Hero (carousel), NextMeetup, PageIntro, LinkList, FormShell, Analytics
    layouts/BaseLayout.astro # <head>, skip link, header, footer
    pages/                   # index, careers, build, funding, community, contact, resources, privacy
    data/photos.ts           # carousel photos + alt text (any number)
    data/events.ts           # reads events.json (generated, gitignored) and picks the next meetup
    lib/resources-markdown.mjs  # Markdown plugin for London.md: 🟢/🟡 markers → classes, build check
    lib/analytics.ts         # trackEvent(): custom Umami events, a no-op when the tracker isn't loaded
    styles/global.css        # tokens (CSS custom properties), base styles, buttons, form styles
  scripts/fetch-events.mjs   # Luma iCal feed → src/data/events.json
backend/                     # forms.php + README: deployed by hand to Marcel's goneo web space, not to GitHub Pages
.github/workflows/deploy.yml  # build + deploy to GitHub Pages: on push to main, daily at 05:17 UTC, or by hand
```

Conventions:

- In-site links go through `url()` from `config.ts`, so the site still works if it's hosted under a sub-path.
- Every form uses `FormShell`, which adds the endpoint, the hidden `form` name, the spam-trap field and a privacy note under the button ("Our privacy policy applies.", or with `sharedWithVolunteers` — Careers, Build, Funding — that we may forward the details to volunteers who can help). The homepage newsletter form uses it too, with `plain` (no white card; the page styles it for the navy band) and `subject` ("Newsletter signup" instead of the heading).
- Help-page resource lists are hard-coded in each page for now (marked TODO); pick them from `London.md` instead.
- Scripts are small `<script>` blocks in the component that needs them. `BaseLayout` adds a `js` class to `<html>`, so the CSS can hide JS-only controls (carousel buttons, resource filters, mobile menu) when scripts don't run.

## Resource data (`London.md`)

Plain Markdown in the repo root (outside `website/`; `astro.config.mjs` tells the dev server to watch it), rendered as-is on `/resources/` through Astro's Markdown pipeline (Sätteri) plus a small plugin, `src/lib/resources-markdown.mjs`. The dev server doesn't reload that plugin: restart `npm run dev` after changing it. The editing conventions are in a comment at the top of the file:

- The title, "About this page" and "Table of Contents" are for readers on GitHub; the website skips them (it has its own header and navigation). Keep the Table of Contents in sync by hand.

- `## Section` and `### Group` headings become the page's contents navigation (sticky sidebar on desktop; main sections as links on small screens). Heading anchors are what other pages link to, e.g. `/resources/#funding`.
- One resource per list item: `- 🟢 [**Name**](https://…) — Description`. 🟢 = checked by us (green tick), 🟡 = suggested by AI, not checked yet (grey dot). A short key in the page intro explains them. The plugin turns the markers into classes and fails the build if a resource has neither.
- Anything else Markdown can do is fine: intro paragraphs, "Best for:" notes, `>` callouts (yellow box), nested items, `<details>` for no-longer-active entries. `<!-- comments -->` are stripped from the page.
- Links to private individuals (e.g. personal LinkedIn profiles) don't belong in descriptions.
- The Resources page's "open a pull request" link points to this file on GitHub.
- No search or filters: the page is meant to be read from top to bottom (Ctrl+F works). Revisit if it gets much longer.
- Help-page lists (Careers, Build, Funding, Community) are hand-picked subsets, still hard-coded (TODO). Plan: parse `London.md` at build time, select items by name, and fail the build if a name doesn't exist, rather than copying entries into page files.

## Behaviours to implement

These come from the design; details are in `DESIGN_BRIEF.md`.

- **Header:** sticky. On the homepage (all screen sizes) the whole header is hidden at the top and slides in, compact and with a shadow, once the hero headline has scrolled out of view; it hides again when scrolling back up. Without JavaScript it's a normal header. Other pages always show it. The brand reads "Tech for Good London" ("Tech for Good" in yellow, "London" in white). Mark the current page with `aria-current="page"`. Below 900px the nav collapses into a menu button (☰ / ✕).
- **Hero carousel:** crossfade every 5s, with dots to jump to a photo (clicking one resets the timer). No previous/next arrows: removed on request, as the photos are decorative. On mobile the dots sit at the top right of the photo, clear of the big logo. It pauses on hover or focus. No separate pause button: Marcel decided against one (2026-11-15), knowing WCAG 2.2.2 asks for a pause control. With `prefers-reduced-motion`, no auto-advance and no fades. It takes any number of photos. The first image loads eagerly; the rest use `loading="lazy"`. Check text contrast over the photo at tablet widths (about 760–1200px), where the text overlaps the photo more.
- **Next-meetup card:** filled from iCal at build time. When no event is upcoming, it shows the last meetup ("Last meetup", muted date badge, event name linking to its Luma page, "Next date coming soon") if that ended within 60 days (`SHOW_PAST_DAYS` in `src/data/events.ts`); otherwise "No meetup scheduled yet". In both cases the button ("Get notified") goes to the mailing-list signup (`#newsletter`), not to Luma: following a Luma calendar doesn't notify people about new events.
  - `scripts/fetch-events.mjs` fetches Luma's public feed and writes all its events (past and upcoming) to `src/data/events.json` (not committed). `npm run build` always refetches (`prebuild`); `npm run dev` fetches only if the file is missing (`predev`), so you can edit the JSON by hand to try the card or the fallback, and `npm run events` refreshes it.
  - If the feed can't be loaded, CI (`CI` env var set) fails the build, so the live site keeps the last good version; locally it warns and keeps the existing file (or an empty list).
  - The feed has no URL field: the event link is taken from the description, the venue from the first part of `LOCATION`. No venue → shown as "Online".
- **Resources page:** `London.md` rendered as one readable list with a contents navigation, no JavaScript. See "Resource data" above.
- **Links:** in-site links to "How can we help?" go to `/#help`, not to the top of the homepage.
- **Analytics:** `Analytics.astro` (end of `<body>`, from `BaseLayout`) loads Umami's script when `analytics.websiteId` in `config.ts` is set; `data-domains` limits counting to techforgood.london, so local and preview visits aren't counted. It tags every link that leaves the site (other host, `http(s)` or `mailto`) with `data-umami-event="outbound-link-click"` and the URL, and Umami counts the clicks. `FormShell` reports `form-sent` with the form name after a successful send. New events go through `trackEvent()` in `src/lib/analytics.ts`.
- **Footer:** three link columns of three (Get involved, Explore, Support) and a bottom line "Website provided by HTTP 403 Limited · hello@techforgood.london" (`site.provider`, `site.contactEmail`); the company name links to the legal information on the Contact page (`/contact/#legal`: company name, number, registered office, email, and a disclaimer for third-party links). No © line: the community isn't a legal entity, so the company that runs the site is named instead (decided 2026-12-14).

## Forms backend (`backend/forms.php`)

**Email format (decided 2026-12-09):** plain text, readable, easy to forward or reply to. Subject `[Tech for Good] <form heading> – <name>`, Reply-To set to the sender's email if the form has one. Short answers as `Label: value` lines (no colon after a label ending in `?` or `…`), long answers and text areas as their own paragraph under the label, `[x] …` for a single checkbox (consent), checkbox/radio groups as the chosen options' labels after the fieldset legend. Footer: the page the form was sent from. The labels are the ones on the page, so the email always matches the form.

- `src/lib/form-email.ts` builds this email from a form in the browser (`formatFormEmail`).
- **Sending (`FormShell` script):** on submit (after the browser's own validation) it POSTs all fields plus `_subject`, `_body` and `_reply_to` (the formatted email) to `formEndpoint` with `fetch`, form-encoded with only an `Accept: application/json` header, so it's a "simple" cross-origin request with no preflight. While sending, the button reads "Sending…". On success the form's contents are replaced by "Thanks, <first name>!" plus the form's `sentText` prop, and focus moves there. On failure an error box appears under the button and the answers stay filled in.
- **Dummy mode:** while `formEndpoint` in `config.ts` is a `#todo` placeholder, nothing is sent: the email is printed to the browser console and the "sent" message appears after a short delay.
- A checkbox with `data-require="<field>"` makes that field required while ticked (the newsletter checkbox requires the email). With `data-reveal` too, the field is hidden and not sent while unticked (the Community page's mailing-list and WhatsApp switches). A container with `data-require-one="<message>"` needs at least one of its checkboxes ticked.

**Server (`backend/forms.php`, live since 2026-12-14 at `https://marcel-juenemann.de/techforgood/backend/forms.php`):** one PHP file, no dependencies (PHP 7.4+), on Marcel's **goneo** web space. Sends with PHP's `mail()` (goneo requires `-f` with an existing goneo mailbox as sender). Settings are constants at the top (recipient, sender, allowed origins); no secrets. It **trusts the client** (decided 2026-12-14): it doesn't repeat each form's required fields, it only checks the spam trap, that a `form` name is there, length limits and email addresses. Setup and testing: `backend/README.md`.

- One endpoint handles all forms (careers, build, funding, community, contact, resources), told apart by a hidden `form` field.
- CORS: answer with `Access-Control-Allow-Origin` set to the site's origin (plus `http://localhost:4321` for local testing), not `*`.
- Honeypot field (`website`), visually hidden, `tabindex="-1"`, `autocomplete="off"`. If it's filled in, answer as if it worked and drop the submission (the script already skips sending then).
- Use `_body` as the email text, `_subject` as the subject (prefixed, length-limited, line breaks removed) and `_reply_to` as Reply-To after checking it's a valid address.
- Respond with JSON (`{"ok": true}` / `{"ok": false}` and a 4xx/5xx status). For a request without `Accept: application/json` (no JavaScript), build the email from the raw fields instead and answer with a small "Thanks, your message was sent" page linking back to the form (only if the referring page is on the site's own origin). Changed from a 303 redirect: the page reloading with an empty form would look as if nothing happened.
- Newsletter signups (the homepage `newsletter` form, and the `newsletter` checkbox on the Resources form): for now it just shows up in the email and Marcel signs the person up by hand. Later the PHP script could add them through the newsletter provider's API (double opt-in).
- The Community form ("Join the community": mailing list and/or WhatsApp group) collects an email and/or a mobile number, and the Resources form can opt people into the newsletter. Keep only what's needed, and describe it in the privacy policy.

## Privacy policy (`/privacy/`)

Written 2026-12-14, kept deliberately short. HTTP 403 Limited (`site.provider.name`) is named as data controller; contact is `site.contactEmail`. It describes the **Umami visit statistics** (no cookies, IP not kept, stored in the EU, deleted after six months) and says there are no tracking cookies: update it if analytics changes (see Decisions), and whenever a form starts collecting something new, or a new third-party service is used ("Who else handles it" already names Mailchimp, the planned newsletter provider: change it if that changes). It says Mailchimp's open and click tracking is on (wanted, covered by the newsletter consent): change it if that's turned off. Form messages are kept until someone asks for deletion (decided 2026-12-14). HTTP 403 Limited is registered with the ICO; the number isn't shown, as it isn't required. Company details aren't repeated: it links to `/contact/#legal`. Change the "Last updated" date at the top of `privacy.astro` with every change.

## Accessibility and performance

- Text contrast 4.5:1 or better, touch targets 44px or larger, a real `<label>` on every input, `aria-label` on icon-only buttons, and `aria-hidden` on decorative SVGs.
- Yellow (`#F5C542`) is only used on navy, never as text on white.
- Images: responsive sizes, AVIF/WebP (Astro's image pipeline), explicit width and height.
- Keep page JavaScript minimal, with no framework runtime in the browser.

## Still open

- **Legal info:** done as a section on the Contact page (`/contact/#legal`, 2026-12-14): HTTP 403 Limited's company number and registered office (from `site.provider`), the contact email, and a disclaimer for third-party links. Still to check: whether an Impressum-style notice is needed if anyone involved is based in Germany.
- Newsletter provider (our own list, not Luma; see Decisions).
- WhatsApp: the form (current plan) or an invite link that needs admin approval. The invite link avoids collecting phone numbers.
- Logo refresh, possibly as an SVG.
