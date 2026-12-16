// 公開中のページ（GitHub Pages）を開いて確かめる（離れた相手とのかるたの中継への通信は止めている）
const { test, checkServedFiles } = require('./harness');
const { TABS, start, openTab } = require('./common');
const ROOT = require('path').resolve(__dirname, '..', '..');
test.use({ siteOrigin: 'https://tochigitfruits.github.io' });

test('公開ページ：ことのは稽古帖', async ({ page, watch }) => {
  await start(page, watch, 'https://tochigitfruits.github.io/kotonoha-keiko/');
  await checkServedFiles(page, watch, ROOT);
  for (const [k] of TABS) await openTab(page, watch, k);
});
