// Markdown plugin (Sätteri, Astro's default Markdown engine) for London.md in the repo root,
// which is rendered as the resources page. Other Markdown files are left alone.
//
// - Removes the "# Tech for Good in London" title (the page renders its own header), the
//   GitHub-only sections ("About this page", "Table of Contents") and <!-- comments -->.
// - The 🟢 / 🟡 marker at the start of a list item becomes a bullet: a green tick ("Checked by us"
//   for screen readers) or a grey dot. The item gets class "res".
// - A list item that starts with a link or bold name but has no marker fails the build,
//   so new entries can't silently skip the "checked" decision.

/** @import { MdastPluginEntry } from 'satteri' */

const MARKERS = {
  '🟢': '<span class="marker checked" role="img" aria-label="Checked by us"></span>',
  '🟡': '<span class="marker" aria-hidden="true"></span>',
};
const GITHUB_ONLY_SECTIONS = ['About this page', 'Table of Contents'];

/** @type {MdastPluginEntry} */
export const resourcesPlugin = (doc) =>
  doc.fileURL?.pathname.endsWith('/London.md') && {
    name: 'tech4good-resources',

    // Drop the title and each GitHub-only section (its ## heading up to the next ## heading).
    before(root, ctx) {
      let skipping = false;
      for (const node of root.children) {
        if (node.type === 'heading' && node.depth <= 2) {
          skipping = node.depth === 1 || GITHUB_ONLY_SECTIONS.includes(ctx.textContent(node).trim());
        }
        if (skipping) ctx.removeNode(node);
      }
    },

    // Editor notes in <!-- comments --> stay in the Markdown, not in the page source.
    html(node, ctx) {
      if (/^<!--[\s\S]*-->\s*$/.test(node.value)) ctx.removeNode(node);
    },

    listItem(node, ctx) {
      const para = node.children[0];
      if (para?.type !== 'paragraph') return;
      const first = para.children[0];

      const marker = first?.type === 'text' && Object.keys(MARKERS).find((m) => first.value.startsWith(m));
      if (!marker) {
        if (first?.type === 'link' || first?.type === 'strong') {
          const entry = ctx.textContent(para).slice(0, 80);
          throw new Error(`London.md: resource without a 🟢 or 🟡 marker: "${entry}"`);
        }
        return;
      }

      const rest = first.value.slice(marker.length).trimStart();
      if (rest) ctx.setField(first, 'value', rest);
      else ctx.removeNode(first);

      ctx.setField(node, 'data', { hProperties: { className: ['res'] } });
      ctx.prependChild(para, { rawHtml: MARKERS[marker] });
    },
  };
