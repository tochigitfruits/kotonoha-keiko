// ことのは稽古帖（index.html 1ファイル）をリポジトリの中身で開いて、各タブ・各画面を確かめる
// 離れた相手とのかるた（Cloudflare Workers の中継）への通信はテストでは止めている
const { test, expect, explore, safeEval } = require('./harness');
const { TABS, start, where, openTab, answerQuiz } = require('./common');

test('起動', async ({ page, watch }) => {
  await start(page, watch);
  await expect(page.locator('#tabs button[data-act="tab"]')).toHaveCount(TABS.length);
});

for (const [k, name] of TABS) {
  test(`タブ：${name}`, async ({ page, watch }) => {
    await start(page, watch);
    await openTab(page, watch, k);
    const key = await where(page);
    await explore(page, watch, {
      name: name, maxClicks: 45, maxRestores: 40,
      skip: ['[data-act^="net-"]', '[data-act="reset-yes"]', '#tabs button'],
      stateKey: where,
      restore: async pg => { await openTab(pg, watch, k); },
    });
    expect(key).toBeTruthy();
  });
}

test('稽古を最後まで（3科目）', async ({ page, watch }) => {
  await start(page, watch);
  await safeEval(page, () => { if (typeof S !== 'undefined') { S.len = 10; } });
  for (const s of ['hyaku', 'kogo', 'kanbun']) {
    await openTab(page, watch, 'home');
    watch.st.action = `稽古で「${s}」を選んだ`;
    const b = page.locator(`#view [data-act="subject"][data-s="${s}"]`);
    if (!(await b.count())) { watch.add('部品が見つからない', `稽古の画面に科目「${s}」のボタンがありません`); continue; }
    await b.click();
    await page.waitForTimeout(300);
    const st = page.locator('#view [data-act="start"]').first();
    if (await st.count()) { await st.click().catch(() => {}); await page.waitForTimeout(300); }
    const n = await answerQuiz(page, watch, 60);
    test.info().annotations.push({ type: '押した数', description: `稽古（${s}）：${n}` });
  }
});
