// Site-wide links and settings. Placeholders are marked TODO and listed in AGENTS.md.

export const site = {
  name: 'Tech for Good Community London',
  shortName: 'Tech for Good',
  description:
    'A volunteer-run community for people using technology to make life better — in London and beyond.',
  contactEmail: '[CONTACT EMAIL]', // TODO
};

export const links = {
  luma: 'https://luma.com/tech-for-good',
  openCollective: '#todo-open-collective', // TODO
  linkedIn: '#todo-linkedin', // TODO
  codeOfConduct: '#todo-code-of-conduct', // TODO
  privacy: '#todo-privacy', // TODO: privacy policy page
  github: 'https://github.com/marceljuenemann/tech4good',
  resourcesSource: 'https://github.com/marceljuenemann/tech4good/blob/main/London.md',
};

// The PHP form endpoint (backend/forms.php on goneo). A value starting with "#" switches the
// forms to dummy mode: they print the email to the browser console instead of sending it.
export const formEndpoint = 'https://marcel-juenemann.de/techforgood/backend/forms.php';

// TODO: the newsletter provider's embedded-form signup address.
export const newsletterEndpoint = '#todo-newsletter';

/** Prefix an in-site path with the configured base (needed if hosted under a sub-path). */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path}`;
}
