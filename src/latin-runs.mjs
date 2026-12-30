// 본문의 좁은 자간은 한글을 위한 값이다. CSS로는 문자 종류별 자간을 줄 수 없어서
// 영문과 숫자가 이어진 구간을 span.latin으로 감싸고 거기서 자간을 되돌린다.
const run = /[A-Za-z0-9][\x21-\x7e]*(?: +[A-Za-z0-9][\x21-\x7e]*)*/g;

export function splitLatin(text) {
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(run)) {
    if (match.index > end) parts.push({ latin: false, text: text.slice(end, match.index) });
    parts.push({ latin: true, text: match[0] });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ latin: false, text: text.slice(end) });
  return parts;
}

const isLatinSpan = (node) => node?.data?.hProperties?.className?.includes('latin');

export function latinRuns() {
  return {
    name: 'latin-runs',
    text(node, ctx) {
      if (isLatinSpan(ctx.parent(node))) return;
      const parts = splitLatin(node.value);
      if (!parts.some(({ latin }) => latin)) return;
      ctx.replaceNode(
        node,
        parts.map(({ latin, text }) =>
          latin
            ? {
                type: 'emphasis',
                data: { hName: 'span', hProperties: { className: ['latin'] } },
                children: [{ type: 'text', value: text }],
              }
            : { type: 'text', value: text },
        ),
      );
    },
  };
}
