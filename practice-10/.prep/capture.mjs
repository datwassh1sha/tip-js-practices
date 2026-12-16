// Снимает HTML-страницу с реальным выводом команд.
// Usage: node capture.mjs <file.txt> <out.png> [width=1280] [height=900]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const [, , file, out, width = "1280", height = "900"] = process.argv;
const prep = path.join(repo, "practice-10", ".prep");
const base = pathToFileURL(prep).href;
const pageUrl = `${base}/terminal.html?f=${encodeURIComponent(file)}`;
const text = readFileSync(path.join(prep, file), "utf8");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const html = text
  .replace(/\r\n/g, "\n")
  .split("\n")
  .map((line) => {
    if (line.startsWith("PS> ")) {
      return `<span class="prompt">PS C:\\practices&gt; </span><span class="cmd">${esc(line.slice(4))}</span>`;
    }
    if (line.startsWith("PASS ")) return `<span class="ok">${esc(line)}</span>`;
    if (line.startsWith("FAIL ")) return `<span class="err">${esc(line)}</span>`;
    return esc(line);
  })
  .join("\n");

const chrome = await launch();
try {
  const page = await openPage(pageUrl);
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: Number(width),
    height: Number(height),
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.evaluate(`document.getElementById('out').innerHTML = ${JSON.stringify(html)}; document.title = 'ready'`);
  await sleep(300);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(out, Buffer.from(shot.data, "base64"));
  console.log("saved", out, "text length", text.length);
} finally {
  await close(chrome);
  await sleep(600);
}
