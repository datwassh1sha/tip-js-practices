// КР3, задания 3 и 4: съёмка HTTP-ответов сервера ПР9 (GET-фильтр и 400 на POST).
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const shots = path.join(repo, "practice-09", "screenshots");
mkdirSync(shots, { recursive: true });
const clientUrl =
  "file:///C:/%D0%9C%D0%98%D0%A0%D0%AD%D0%90/2%20%D1%81%D0%B5%D0%BC%D0%B5%D1%81%D1%82%D1%80/%D0%A2%D0%98%D0%9F/tip-js-practices/practice-09/.prep/client.html";

async function withPage(action) {
  const chrome = await launch();
  try {
    const page = await openPage(clientUrl);
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 780, deviceScaleFactor: 1, mobile: false });
    for (let i = 0; i < 100; i += 1) {
      if (await page.evaluate("/^\\d{3}$/.test(document.getElementById('code')?.textContent ?? '')")) break;
      await sleep(150);
    }
    await sleep(400);
    return await action(page);
  } finally {
    await close(chrome);
    await sleep(800);
  }
}

// Задание 3: GET /api/tasks?completed=true — 200 и только выполненные задачи.
await withPage(async page => {
  console.log("GET:", await page.evaluate("document.getElementById('code').textContent"));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr9-get-completed-200.png"), Buffer.from(shot.data, "base64"));
});

// Задание 4: POST без title — заголовок берётся из фактических заголовков ответа.
await withPage(async page => {
  await page.evaluate("run('POST', '/tasks', JSON.stringify({ priority: 'high', categoryId: 2 }))").catch(() => {});
  await sleep(1200);
  console.log("POST:", await page.evaluate("document.getElementById('code').textContent"));
  console.log(await page.evaluate("document.getElementById('hint').textContent"));
  console.log(await page.evaluate("document.getElementById('body').innerText"));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr9-post-400.png"), Buffer.from(shot.data, "base64"));
});
