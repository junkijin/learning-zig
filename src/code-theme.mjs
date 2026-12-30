// Gruvbox light 팔레트로 만든 코드 테마.
// 원래 테마보다 색을 덜 쓴다. 변수와 함수는 본문색으로 두고,
// 주석은 설명 역할을 하므로 gray(#928374) 대신 더 진한 fg3을 쓴다.
const c = {
  bg0_h: '#f9f5d7',
  fg1: '#3c3836',
  fg3: '#665c54',
  red: '#9d0006',
  green: '#79740e',
  blue: '#076678',
  purple: '#8f3f71',
  orange: '#af3a03',
};

export const codeTheme = {
  name: 'gruvbox-light-quiet',
  type: 'light',
  colors: { 'editor.background': c.bg0_h, 'editor.foreground': c.fg1 },
  settings: [
    { settings: { foreground: c.fg1, background: c.bg0_h } },
    { scope: ['comment'], settings: { foreground: c.fg3 } },
    { scope: ['string'], settings: { foreground: c.green } },
    { scope: ['keyword', 'storage'], settings: { foreground: c.red } },
    { scope: ['keyword.operator'], settings: { foreground: c.fg1 } },
    { scope: ['keyword.type'], settings: { foreground: c.blue } },
    {
      scope: ['constant.numeric', 'keyword.constant', 'constant.character.escape'],
      settings: { foreground: c.purple },
    },
    { scope: ['support.function.builtin'], settings: { foreground: c.orange } },
  ],
};
