// Съёмка React-клиента ПР8 против API ПР10 (preview-сборка, порт 4173).
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const shots = path.join(repo, "practice-10", "screenshots");
mkdirSync(shots, { recursive: true });

const setValue = (page, selector, value, tag = "HTMLInputElement") =>
  page.evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  const setter = Object.getOwnPropertyDescriptor(window.${tag}.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
})()`);

const chrome = await launch();
try {
  const page = await openPage("http://127.0.0.1:4173/");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 1360,
    height: 1250,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.confirm = () => true; window.alert = (m) => { window.__lastAlert = String(m); };",
  });
  await page.evaluate("window.confirm = () => true; window.alert = (m) => { window.__lastAlert = String(m); };");
  for (let i = 0; i < 120; i += 1) {
    if ((await page.evaluate("document.querySelectorAll('ul li').length")) > 0) break;
    await sleep(150);
  }
  await sleep(600);

  const state = async () =>
    JSON.parse(
      await page.evaluate(`JSON.stringify({
      status: document.querySelector('p[role="status"]')?.textContent ?? '',
      alert: document.querySelector('p[role="alert"]')?.textContent ?? '',
      total: [...document.querySelectorAll('section p')].map(p => p.textContent).find(t => t.startsWith('В последней полученной выборке')) ?? '',
      titles: [...document.querySelectorAll('ul li strong')].map(e => e.textContent),
    })`),
    );

  console.log("initial", JSON.stringify(await state()));

  // Фильтры варианта 7 по умолчанию: q=провер. Очищаем поиск, чтобы создать задачу.
  await setValue(page, "#q", "");
  await sleep(600);

  // Создание задачи.
  await setValue(page, "#title", "Проверить сервер");
  await setValue(page, "#priority", "high", "HTMLSelectElement");
  await setValue(page, "#categoryId", "2", "HTMLSelectElement");
  await sleep(200);
  await page.evaluate("document.querySelector('form button[type=\"submit\"]').click()");
  await sleep(900);
  console.log("after create", JSON.stringify(await state()));

  let shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "pr10-ui-created.png"), Buffer.from(shot.data, "base64"));

  // Редактирование: открыть форму редактирования и сохранить новое название.
  await page.evaluate(`(() => {
    const item = [...document.querySelectorAll('ul li')].find(li => li.textContent.includes('Проверить сервер'));
    [...item.querySelectorAll('button')].find(b => b.textContent.includes('Редактировать')).click();
  })()`);
  await sleep(400);
  await setValue(page, "#title", "Проверить сервер — обновлено");
  await sleep(150);
  await page.evaluate("document.querySelector('form button[type=\"submit\"]').click()");
  await sleep(900);
  console.log("after edit", JSON.stringify(await state()));

  // Переключение статуса.
  await page.evaluate(`(() => {
    const item = [...document.querySelectorAll('ul li')].find(li => li.textContent.includes('Проверить сервер — обновлено'));
    [...item.querySelectorAll('button')].find(b => b.textContent.includes('Переключить статус')).click();
  })()`);
  await sleep(900);
  console.log("after toggle", JSON.stringify(await state()));

  // Фильтр «Выполненные=true»: задача должна остаться, но уже как выполненная.
  await setValue(page, "#completed-filter", "true", "HTMLSelectElement");
  await sleep(800);
  console.log("after filter completed=true", JSON.stringify(await state()));

  shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "pr10-ui-filter.png"), Buffer.from(shot.data, "base64"));

  // Удаление.
  await setValue(page, "#completed-filter", "", "HTMLSelectElement");
  await sleep(700);
  await page.evaluate(`(() => {
    const item = [...document.querySelectorAll('ul li')].find(li => li.textContent.includes('Проверить сервер — обновлено'));
    [...item.querySelectorAll('button')].find(b => b.textContent.includes('Удалить')).click();
  })()`);
  await sleep(900);
  console.log("after delete", JSON.stringify(await state()));

  // Вариант 7: восстановить исходный набор.
  await page.evaluate("document.querySelectorAll('button').forEach(b => { if (b.textContent.includes('Восстановить набор')) b.click(); })");
  await sleep(900);
  console.log("after reset", JSON.stringify(await state()));
} finally {
  await close(chrome);
  await sleep(800);
}
