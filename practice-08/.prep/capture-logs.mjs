// КР3, задание 2: фиксация последовательности console.log из useTaskData.
// После установки перехватчика страница перезагружается, поэтому цикл «loading -> ready»
// фиксируется с первого рендера. К строке добавляется номер кадра и последний GET из Network.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const out = path.join(repo, "practice-08/.prep/scenario.json");

const installProbe = `
(() => {
  window.__kr3 = { frame: 0, lastNetwork: '(запросов ещё нет)' };
  const original = console.log;
  console.log = (...args) => {
    if (typeof args[0] === 'string' && args[0].startsWith('[useTaskData]')) {
      window.__kr3.frame += 1;
      original('[render #' + window.__kr3.frame + ']', ...args, '· Network:', window.__kr3.lastNetwork);
      return;
    }
    original(...args);
  };
  const seen = new Set(performance.getEntriesByType('resource').map(e => e.name + '@' + e.startTime));
  setInterval(() => {
    for (const entry of performance.getEntriesByType('resource')) {
      const key = entry.name + '@' + entry.startTime;
      if (seen.has(key) || !entry.name.includes('/api/')) continue;
      seen.add(key);
      window.__kr3.lastNetwork = entry.name.replace('http://127.0.0.1:5505', '') + ' → 200, ' + Math.round(entry.duration) + ' ms';
    }
  }, 40);
})()
`;

const chrome = await launch();
try {
  const page = await openPage("http://127.0.0.1:5173/");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.send("Page.enable");
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: installProbe });
  await page.send("Page.reload", { ignoreCache: true });

  const waitReady = async () => {
    for (let i = 0; i < 250; i += 1) {
      const ready = await page.evaluate("document.querySelector('[aria-busy]')?.getAttribute('aria-busy') === 'false' && window.__kr3?.frame > 0");
      if (ready) return;
      await sleep(100);
    }
    throw new Error('нет готовности');
  };
  await waitReady();
  await sleep(300);

  const all = () => page.consoleMessages.filter(m => m.text.includes('[useTaskData]')).map(m => m.text);
  const steps = [];
  const push = (from, note) => {
    steps.push({ note, logs: all().slice(from) });
    console.log(note, '=>', JSON.stringify(all().slice(from)));
    return all().length;
  };

  let count = push(0, 'монтирование: первый рендер хука — идёт загрузка, задач ещё нет');
  await page.evaluate("[...document.querySelectorAll('button')].find(b => b.textContent === 'Сбросить фильтры')?.click()");
  await waitReady();
  await sleep(200);
  count = push(count, 'сброс фильтров: новый GET, снова loading → ready');
  await page.evaluate("[...document.querySelectorAll('li button')].find(b => b.textContent === 'Переключить статус')?.click()");
  await waitReady();
  await sleep(300);
  push(count, 'PATCH статуса подтверждён, выполняется повторный GET');
  console.log('summary:', await page.evaluate("document.querySelector('section[aria-busy] p:nth-of-type(1)')?.innerText"));
  writeFileSync(out, JSON.stringify(steps, null, 2));
} finally {
  await close(chrome);
  await sleep(800);
}
