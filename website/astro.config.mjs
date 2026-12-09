// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { resourcesPlugin } from './src/lib/resources-markdown.mjs';

// The resource list lives in the repo root (London.md is linked from elsewhere on GitHub),
// outside this project, so the dev server has to be told to watch it.
const londonMd = decodeURIComponent(new URL('../London.md', import.meta.url).pathname);

// TODO: set `site` once the domain is decided. If hosting at
// <user>.github.io/<repo> instead of a custom domain, also set `base`.
export default defineConfig({
  site: 'https://example.org',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  markdown: { processor: satteri({ mdastPlugins: [resourcesPlugin] }) },
  vite: {
    plugins: [
      {
        name: 'watch-london-md',
        configureServer(server) {
          server.watcher.add(londonMd);
        },
      },
    ],
  },
});
