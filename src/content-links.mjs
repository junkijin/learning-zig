// content/의 문서끼리는 ./04-pointers.md처럼 파일 경로로 연결한다.
// GitHub이나 에디터에서도 링크가 살아 있고, 빌드할 때는 사이트 주소로 바뀐다.
export function contentLinks(base) {
  return {
    name: 'content-links',
    link(node, ctx) {
      const match = node.url.match(/^\.\/(?:\d+-)?([\w-]+)\.md(#.*)?$/);
      if (!match) return;
      const [, slug, hash = ''] = match;
      const path = slug === 'index' ? '' : `${slug}/`;
      ctx.setProperty(node, 'url', `${base}${path}${hash}`);
    },
  };
}
