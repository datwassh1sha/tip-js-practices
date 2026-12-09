// КР3, задание 1: фильтр «Завершённые» в приложении ПР7.
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const shots = path.join(repo, "practice-07", "screenshots");
mkdirSync(shots, { recursive: true });

const setValue = (page, selector, value, tag = "HTMLInputElement") => page.evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  const setter = Object.getOwnPropertyDescriptor(window.${tag}.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
})()`);

const chrome = await launch();
try {
  const page = await openPage("http://127.0.0.1:5174/");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1650, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 120; i += 1) {
    if (await page.evaluate("document.getElementById('root')?.innerHTML.length ?? 0") > 300) break;
    await sleep(150);
  }
  await sleep(500);
  await setValue(page, "#filter-q", "");
  await sleep(300);
  await page.evaluate("[...document.querySelectorAll('button.chip')].find(b => b.textContent.startsWith('Завершённые'))?.click()");
  await sleep(500);
  console.log(await page.evaluate(`JSON.stringify({
    pressed: [...document.querySelectorAll('button.chip')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed')]),
    status: document.getElementById('filter-completed').value,
    found: document.querySelector('section[aria-label="Список задач"] p[role="status"]')?.textContent,
    titles: [...document.querySelectorAll('li .task__title')].map(e => e.textContent),
    badges: [...document.querySelectorAll('li .task__meta')].map(e => e.textContent),
    empty: document.querySelector('.empty')?.textContent ?? null,
  }, null, 2)`));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr7-filter-completed.png"), Buffer.from(shot.data, "base64"));
} finally {
  await close(chrome);
  await sleep(800);
}
