// КР3, задание 4: POST /api/tasks с невалидным телом -> 400 и структурированная ошибка.
import { writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const clientUrl =
  "file:///C:/%D0%9C%D0%98%D0%A0%D0%AD%D0%90/2%20%D1%81%D0%B5%D0%BC%D0%B5%D1%81%D1%82%D1%80/%D0%A2%D0%98%D0%9F/tip-js-practices/practice-09/.prep/client.html";
const request = process.argv[2] && process.argv[2].endsWith(".json")
  ? JSON.parse(readFileSync(process.argv[2], "utf8"))
  : process.argv[2] ? JSON.parse(process.argv[2]) : { method: "POST", path: "/tasks", body: JSON.stringify({ priority: "high", categoryId: 2 }) };
const out = process.argv[3] ?? "kr3-pr9-post-400.png";

const chrome = await launch();
try {
  const page = await openPage(clientUrl);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 640, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 100; i += 1) {
    if (await page.evaluate("/^\\d{3}$/.test(document.getElementById('code')?.textContent ?? '')")) break;
    await sleep(150);
  }
  await page.evaluate(`run(${JSON.stringify(request.method)}, ${JSON.stringify(request.path)}, ${JSON.stringify(request.body === undefined ? null : request.body)})`).catch(() => {});
  await sleep(1000);
  console.log("STATUS:", await page.evaluate("document.getElementById('code').textContent"));
  console.log(await page.evaluate("document.getElementById('hint').textContent"));
  console.log(await page.evaluate("document.getElementById('body').innerText"));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(repo, "practice-09", "screenshots", out), Buffer.from(shot.data, "base64"));
} finally {
  await close(chrome);
  await sleep(800);
}
