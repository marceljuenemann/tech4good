// Turns a filled-in site form into a readable plain-text email, using the labels people saw.
// Runs in the browser (imported by FormShell's script).
//
// Example result:
//
//   Subject: [Tech for Good] Get career advice – Jane Doe
//   Reply-To: jane@example.com
//
//   Name: Jane Doe
//   Email: jane@example.com
//   LinkedIn profile: https://linkedin.com/in/jane
//   Where are you now? Working in tech, want more impact
//
//   What would you like advice on?
//   I've been a backend developer for six years and …
//
//   --
//   Sent from https://example.org/careers/

export interface FormEmail {
  subject: string;
  /** The sender's address, if the form asked for one: reply to it directly. */
  replyTo: string | null;
  body: string;
}

/** Answers longer than this go in their own paragraph instead of on a "Label: value" line. */
const LONG_ANSWER = 60;

export function formatFormEmail(form: HTMLFormElement): FormEmail {
  const blocks: string[] = []; // short lines are grouped; each long answer is its own block
  let shortLines: string[] = [];
  const flushShort = () => {
    if (shortLines.length) blocks.push(shortLines.join('\n'));
    shortLines = [];
  };
  const addAnswer = (label: string, value: string, long = false) => {
    if (long || value.length > LONG_ANSWER || value.includes('\n')) {
      flushShort();
      blocks.push(`${label}\n${value}`);
    } else {
      shortLines.push(/[?…]$/.test(label) ? `${label} ${value}` : `${label}: ${value}`);
    }
  };

  const seenGroups = new Set<string>();
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
    if (el.disabled || el.type === 'hidden' || el.closest('.hp')) continue;

    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      const group = Array.from(form.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(el.name)}"]`));
      if (group.length === 1) {
        // A single checkbox, e.g. consent: the label is the statement itself.
        shortLines.push(`[${el.checked ? 'x' : ' '}] ${labelText(el)}`);
        continue;
      }
      if (seenGroups.has(el.name)) continue;
      seenGroups.add(el.name);
      const chosen = group.filter((i) => i.checked).map(labelText);
      const legend = el.closest('fieldset')?.querySelector('legend');
      if (chosen.length) addAnswer(legend ? cleanText(legend) : el.name, chosen.join(', '));
      continue;
    }

    // A select's text, unless it's still on an empty placeholder option ("Choose one").
    const value = el instanceof HTMLSelectElement ? (el.value ? (el.selectedOptions[0]?.text ?? '') : '') : el.value;
    if (value.trim()) addAnswer(labelText(el), value.trim(), el instanceof HTMLTextAreaElement);
  }
  flushShort();

  const title = formTitle(form);
  const name = (form.elements.namedItem('name') as HTMLInputElement | null)?.value.trim();
  const replyTo = form.querySelector<HTMLInputElement>('input[type="email"]')?.value.trim() || null;
  const pageUrl = location.origin + location.pathname;

  return {
    subject: `[Tech for Good] ${title}${name ? ` – ${name}` : ''}`,
    replyTo,
    body: `${blocks.join('\n\n')}\n\n--\nSent from ${pageUrl}`,
  };
}

/** The text of a control's <label>, without the control itself or hints like "(optional)". */
function labelText(el: HTMLElement): string {
  const label = el.closest('label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
  return label ? cleanText(label) : (el.getAttribute('name') ?? '');
}

function cleanText(node: Element): string {
  const copy = node.cloneNode(true) as Element;
  copy.querySelectorAll('input, select, textarea, .optional').forEach((n) => n.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim().replace(/:$/, '');
}

/** The form's data-subject, its heading (aria-labelledby) or its aria-label. */
function formTitle(form: HTMLFormElement): string {
  if (form.dataset.subject) return form.dataset.subject;
  const headingId = form.getAttribute('aria-labelledby');
  const heading = headingId ? document.getElementById(headingId) : null;
  return (heading ? cleanText(heading) : form.getAttribute('aria-label')) || 'Website form';
}
