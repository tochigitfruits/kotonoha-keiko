// いろいろな画面の幅・再読み込み・保存データで動かして、表示崩れや不具合の疑いを探す（ことのは稽古帖）
// ここで見つけたことはテストの失敗にはせず、「見つかった点」として結果に載せる
const { test, safeEval, checkLayout, shot, tryInputs, corruptStorage, note, freshGoto, VIEWPORTS } = require('./harness');
const { TABS, start, openTab, answerQuiz } = require('./common');
test.use({ soft: true });

for (const vp of VIEWPORTS) {
  test.describe(`画面の幅：${vp.name}`, () => {
    test.use(vp.use);
    test(`表示の確認：ことのは稽古帖・${vp.name}`, async ({ page, watch }) => {
      await start(page, watch);
      for (const [k, name] of TABS) {
        await openTab(page, watch, k);
        await checkLayout(page, `${name}・${vp.name}`, { mobile: vp.mobile });
        await shot(page, `${name}・${vp.name}`);
      }
      // 稽古の問題の画面
      await openTab(page, watch, 'home');
      const b = page.locator('#view [data-act="subject"]').first();
      if (await b.count()) {
        await b.click(); await page.waitForTimeout(300);
        const st = page.locator('#view [data-act="start"]').first();
        if (await st.count()) { await st.click().catch(() => {}); await page.waitForTimeout(300); }
        await checkLayout(page, `稽古の問題・${vp.name}`, { mobile: vp.mobile });
        await shot(page, `稽古の問題・${vp.name}`);
        await answerQuiz(page, watch, 8);
        await checkLayout(page, `稽古の答え合わせ・${vp.name}`, { mobile: vp.mobile });
      }
      // 時間・音の設定（重ね表示）
      for (const id of ['tempoBtn', 'soundBtn']) {
        await safeEval(page, () => { if (typeof closeDlg === 'function') closeDlg(); });
        await page.locator('#' + id).click().catch(() => {});
        await page.waitForTimeout(300);
        await checkLayout(page, `${id === 'tempoBtn' ? '時間' : '音'}の設定・${vp.name}`, { mobile: vp.mobile });
        await shot(page, `${id === 'tempoBtn' ? '時間' : '音'}の設定・${vp.name}`);
      }
    });
  });
}

test('入力の境界値', async ({ page, watch }) => {
  await start(page, watch);
  for (const [k, name] of TABS) {
    await openTab(page, watch, k);
    await tryInputs(page, watch, { name, root: '#view' });
  }
});

test('再読み込み・保存データ', async ({ page, watch }) => {
  await start(page, watch);
  await openTab(page, watch, 'home');
  await answerQuiz(page, watch, 1);
  watch.st.action = '再読み込みした';
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
  const t0 = await page.locator('#view').evaluate(e => e.innerText.trim().length).catch(() => 0);
  if (t0 < 20) note('bug', '再読み込みで画面が出ない', `再読み込みすると画面がほとんど空になります（${t0} 文字）`, '再読み込み');
  watch.st.action = '保存データを壊して開き直した';
  const k = await corruptStorage(page);
  await freshGoto(page, '/'); await page.waitForTimeout(2000);
  const t = await page.locator('#view').evaluate(e => e.innerText.trim().length).catch(() => 0);
  if (t < 20) note('bug', '保存データが壊れると開けない', `端末に残したデータ（${k} 件）が壊れていると、画面がほとんど空になります`, '保存データ');
  await shot(page, '保存データを壊したあと');
});
