import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { contentLinks } from './src/content-links.mjs';
import { latinRuns } from './src/latin-runs.mjs';
import { sections } from './src/sections.mjs';

// GitHub Pages는 저장소 이름을 하위 경로로 쓴다
const base = '/learning-zig/';

export default defineConfig({
  base,
  trailingSlash: 'always',
  markdown: {
    processor: satteri({ mdastPlugins: [contentLinks(base), latinRuns(), sections()] }),
    shikiConfig: { theme: 'gruvbox-light-hard' },
  },
});
