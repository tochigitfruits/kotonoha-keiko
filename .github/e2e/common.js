// ことのは稽古帖のテストで共通に使う動かし方（画面の切り替えは、アプリの tab() と画面の積み重ね stack で行われる）
const { expect, freshGoto, safeEval } = require('./harness');
const TABS = [['home', '稽古'], ['hyaku', '百人一首'], ['kogo', '古語'], ['kanbun', '漢文']];
async function start(page, watch, url = '/') {
  await freshGoto(page, url);
  await expect(page).toHaveTitle(/ことのは稽古帖/);
  await expect(page.locator('#tabs button[data-act="tab"]').first()).toBeVisible({ timeout: 20000 });
  const t = await page.locator('#view').evaluate(e => e.innerText.trim()).catch(() => '');
  if (t.length < 20) watch.add('画面が空', `最初の画面がほとんど空です（${t.length} 文字）`);
}
// 今の画面（積み重ねの名前と、重ね表示が開いているか）
const where = page => page.evaluate(() => (typeof stack !== 'undefined' ? stack.map(s => s.name).join('>') : '?') + (document.getElementById('dlg') && !document.getElementById('dlg').hidden ? '|dlg' : ''));
async function openTab(page, watch, k) {
  watch.st.action = `「${(TABS.find(x => x[0] === k) || [k, k])[1]}」のタブを開いた`;
  await safeEval(page, n => { if (typeof closeDlg === 'function') closeDlg(); if (typeof tab === 'function') tab(n); }, k);
  await page.waitForTimeout(300);
  const t = await page.locator('#view').evaluate(e => e.innerText.trim()).catch(() => '');
  if (t.length < 20) watch.add('画面が空', `「${k}」の画面がほとんど空です（${t.length} 文字）`);
  return t;
}
// 稽古の問題に答えて進む（選択肢は先頭を選ぶ。自分で判定する問題は「できた」「できなかった」を交互に）
async function answerQuiz(page, watch, max = 40) {
  let n = 0;
  for (let k = 0; k < max; k++) {
    const b = page.locator('#view [data-act="choose"]:not([disabled]), #view [data-act="lsel"]:not([disabled]), #view [data-act="reveal"], #view [data-act="self"], #view [data-act="next"], #view [data-act="lnext"], #view [data-act="finish"]').first();
    if (!(await b.count()) || !(await b.isVisible().catch(() => false))) break;
    const label = ((await b.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    watch.st.action = `稽古の画面で「${label}」を押した`;
    await b.click({ timeout: 2000 }).catch(() => {});
    n++;
    await page.waitForTimeout(150);
  }
  return n;
}
module.exports = { TABS, start, where, openTab, answerQuiz };
