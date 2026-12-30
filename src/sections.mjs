// 본문을 <section>으로 묶는다. 소제목(##)과 구분선(---)에서 새 section이 시작되고,
// 첫 소제목 앞의 도입부도 하나의 section이 된다.
const startsSection = (node) =>
  (node.type === 'heading' && node.depth === 2) || node.type === 'thematicBreak';

export function sections() {
  return {
    name: 'sections',
    before(root, ctx) {
      const groups = [];
      for (const node of root.children) {
        if (groups.length === 0 || startsSection(node)) groups.push([]);
        groups.at(-1).push(node);
      }
      ctx.setProperty(
        root,
        'children',
        groups.map((children) => ({ type: 'blockquote', data: { hName: 'section' }, children })),
      );
    },
  };
}
