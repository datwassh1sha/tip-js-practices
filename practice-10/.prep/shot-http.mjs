// Ручные HTTP-запросы к API ПР10 через реальный fetch из страницы (файл во временной папке, origin null).
// Usage: node shot-http.mjs <name> '<json request>'
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const name = process.argv[2];
const request = JSON.parse(process.argv[3]);
const shots = path.join(repo, "practice-10", "screenshots");
mkdirSync(shots, { recursive: true });
const toUrl = (p) => "file:///" + p.replace(/\\/g, "/").split("/").map(encodeURIComponent).join("/");
const pageUrl = toUrl(path.join(repo, "practice-10", ".prep", "http-client.html"));

const chrome = await launch();
try {
  const page = await openPage(pageUrl);
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 1180,
    height: 760,
    deviceScaleFactor: 1,
    mobile: false,
  });
  for (let i = 0; i < 50; i += 1) {
    if (await page.evaluate("window.__ready === true")) break;
    await sleep(100);
  }
  await page
    .evaluate(
      `run(${JSON.stringify(request.method)}, ${JSON.stringify(request.path)}, ${JSON.stringify(request.body ?? null)})`,
    )
    .catch((e) => console.log("eval error", e.message));
  await sleep(1200);
  const data = JSON.parse(
    await page.evaluate(
      `JSON.stringify({ code: document.getElementById('code').textContent, hint: document.getElementById('hint').textContent, body: document.getElementById('out').textContent })`,
    ),
  );
  console.log(data.code, "|", data.hint);
  console.log(data.body);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, name), Buffer.from(shot.data, "base64"));
} finally {
  await close(chrome);
  await sleep(800);
}
