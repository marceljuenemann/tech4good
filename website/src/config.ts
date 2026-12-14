// Site-wide links and settings. Placeholders are marked TODO and listed in AGENTS.md.

export const site = {
  name: 'Tech for Good Community London',
  shortName: 'Tech for Good',
  description:
    'Monthly meetups for developers, entrepreneurs, non-profits, funders and anyone building tech that makes life better. Volunteer-run, in London.',
  contactEmail: 'hello@techforgood.london',
  /**
   * The company that provides the website (the community itself isn't a legal entity). Named in the
   * footer; full details in the legal information on the Contact page (/contact/#legal).
   */
  provider: {
    name: 'HTTP 403 Limited',
    registeredIn: 'England and Wales',
    companyNumber: '16781742',
    registeredOffice: '483 Green Lanes, London, England, N13 4BS',
  },
};

export const links = {
  luma: 'https://luma.com/tech-for-good',
  openCollective: 'https://opencollective.com/techforgood-london',
  linkedIn: 'https://www.linkedin.com/company/136944082/',
  privacy: url('/privacy/'),
  /** Organisers' LinkedIn profiles, linked from the homepage's "About us". */
  organisers: {
    marcel: 'https://www.linkedin.com/in/marcel-juenemann/',
    nila: 'https://www.linkedin.com/in/achianila/',
  },
  resourcesSource: 'https://github.com/marceljuenemann/tech4good/blob/main/London.md',
};

// The PHP form endpoint (backend/forms.php on goneo). A value starting with "#" switches the
// forms to dummy mode: they print the email to the browser console instead of sending it.
export const formEndpoint = 'https://marcel-juenemann.de/techforgood/backend/forms.php';

// Umami Cloud analytics: cookie-free, so no consent banner. Nothing loads while websiteId is empty.
// Only visits on `domains` are counted (not localhost or previews). See components/Analytics.astro.
export const analytics = {
  // From Umami Cloud (EU region): Settings → Websites → Edit. Empty = no analytics.
  websiteId: 'fcf19c9d-6812-4a9f-a634-cfe1532a9955',
  scriptUrl: 'https://cloud.umami.is/script.js',
  domains: 'techforgood.london',
};

/** Prefix an in-site path with the configured base (needed if hosted under a sub-path). */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path}`;
}
