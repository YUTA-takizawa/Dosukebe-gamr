// アプリアイコンを生成する: node tools/icons.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const s of [192, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<body style="margin:0"><svg width="${s}" height="${s}" viewBox="0 0 100 100">
      <rect width="100" height="100" fill="#14080f"/><rect x="22" y="22" width="56" height="56" rx="13" fill="#b3264a"/>
      ${[[36,36],[64,36],[50,50],[36,64],[64,64]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`).join('')}</svg></body>`);
    await p.screenshot({ path: `public/icon-${s}.png` });
  }
  await b.close();
})();
