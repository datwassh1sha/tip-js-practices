import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const base = pathToFileURL(path.join(repo, "practice-10", ".prep")).href;
const chrome = await launch();
try {
  const page = await openPage(`${base}/terminal.html?f=${encodeURIComponent("10-curl.txt")}`);
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(1500);
  console.log("title", await page.evaluate("document.title"));
  console.log("url", await page.evaluate("location.href"));
  console.log("text", (await page.evaluate("document.getElementById('out').innerText")).slice(0, 200));
  console.log("len", await page.evaluate("document.getElementById('out').innerText.length"));
} finally {
  await close(chrome);
}
