// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { resourcesPlugin } from './src/lib/resources-markdown.mjs';

// The resource list lives in the repo root (London.md is linked from elsewhere on GitHub),
// outside this project, so the dev server has to be told to watch it.
const londonMd = decodeURIComponent(new URL('../London.md', import.meta.url).pathname);

export default defineConfig({
  site: 'https://techforgood.london',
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
