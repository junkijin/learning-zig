import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { codeTheme } from './src/code-theme.mjs';
import { contentLinks } from './src/content-links.mjs';

// GitHub Pages는 저장소 이름을 하위 경로로 쓴다
const base = '/learning-zig/';

export default defineConfig({
  base,
  trailingSlash: 'always',
  markdown: {
    processor: satteri({ mdastPlugins: [contentLinks(base)] }),
    shikiConfig: { theme: codeTheme },
  },
});
