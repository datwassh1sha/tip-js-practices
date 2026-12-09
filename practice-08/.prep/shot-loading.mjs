// КР3, задание 2: скриншот со шагом загрузки (isLoading = true).
// Временно добавляет серверную задержку 1500 мс на GET /api/tasks,
// снимает кадр в панели Network-стиля и восстанавливает исходный файл сервера.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const serverPath = path.join(repo, "practice-08/api/server.mjs");
const shots = path.join(repo, "practice-08/screenshots");
mkdirSync(shots, { recursive: true });

const original = readFileSync(serverPath, "utf8");
const marker = 'if (method === "GET" && url.pathname === "/api/tasks") {';
if (!original.includes(marker)) throw new Error("Маркер не найден: сервер изменился");
const patched = original.replace(
  marker,
  `${marker}\n        // временная задержка для наглядности шага загрузки\n        await new Promise((resolve) => setTimeout(resolve, 1500));`,
);
writeFileSync(serverPath, patched);

const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);

const server = spawn(process.execPath, ["api/server.mjs"], { cwd: path.join(repo, "practice-08"), stdio: "ignore" });
const chrome = await launch();
const shotsTaken = [];
try {
  await sleep(1200);
  const page = await openPage("http://127.0.0.1:5173/");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 100; i += 1) {
    if (await page.evaluate("document.getElementById('root')?.innerHTML.length ?? 0") > 300) break;
    await sleep(100);
  }
  // Ждём появления формы и запросов нагрузочной выборки.
  for (let i = 0; i < 100; i += 1) {
    const loading = await page.evaluate("document.querySelector('[aria-busy=\"true\"]') !== null");
    if (loading) break;
    await sleep(100);
  }
  await sleep(200);
  const busy = await page.evaluate("JSON.stringify({ busy: document.querySelector('[aria-busy]')?.getAttribute('aria-busy'), notice: [...document.querySelectorAll('p,section h2,p')].map(e => e.innerText).join(' | ').slice(0, 300) })");
  console.log("STATE DURING LOAD:", busy);
  console.log("logs:", JSON.stringify(page.consoleMessages.map(m => m.type + ': ' + m.text)));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr8-loading-state.png"), Buffer.from(shot.data, "base64"));
  shotsTaken.push("kr3-pr8-loading-state.png");
} finally {
  await close(chrome);
  server.kill();
  writeFileSync(serverPath, original);
  await sleep(500);
}
console.log("restored:", readFileSync(serverPath, "utf8") === original, shotsTaken);
