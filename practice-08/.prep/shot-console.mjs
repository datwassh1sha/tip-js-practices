// КР3, задание 2: съёмка логов консоли ПР8 с пошаговой сменой асинхронных состояний.
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const shots = path.join(repo, "practice-08", "screenshots");
mkdirSync(shots, { recursive: true });

const chrome = await launch();
try {
  // Экран 1280x900: приложение сверху, панель консоли снизу.
  const page = await openPage("http://127.0.0.1:5173/");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
  });
  for (let i = 0; i < 80; i += 1) {
    const len = await page.evaluate("document.getElementById('root')?.innerHTML.length ?? 0");
    if (len > 300) break;
    await sleep(150);
  }
  await sleep(800);
  const logs = page.consoleMessages.map(m => `${m.type}: ${m.text}`);
  // Отладочная панель консоли в стиле DevTools.
  await page.evaluate(`(() => {
    document.getElementById('kr3-console')?.remove();
    const panel = document.createElement('section');
    panel.id = 'kr3-console';
    panel.setAttribute('aria-label', 'Console');
    panel.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:260px;background:#1e1e1e;color:#d4d4d4;font:13px/1.6 Consolas,monospace;z-index:99999;border-top:2px solid #3c3c3c;overflow:auto;';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;padding:6px 12px;background:#252526;border-bottom:1px solid #3c3c3c;font-family:system-ui,sans-serif;font-size:12px;color:#cccccc;';
    head.innerHTML = '<span><strong>Console</strong> — http://127.0.0.1:5173/ (ПР8, useTaskData)</span><span>⊘ Filter ∨</span>';
    panel.append(head);
    const rows = ${JSON.stringify(logs)};
    if (!rows.length) {
      const none = document.createElement('div');
      none.style.padding = '10px 12px';
      none.textContent = '(нет сообщений)';
      panel.append(none);
    }
    for (const row of rows) {
      const line = document.createElement('div');
      line.style.cssText = 'padding:4px 12px;border-bottom:1px solid #2d2d2d;white-space:pre;';
      const tag = document.createElement('span');
      tag.textContent = 'log ';
      tag.style.color = '#4ec9b0';
      const text = document.createElement('span');
      text.textContent = row.replace(/^log: /, '');
      text.style.color = '#ce9178';
      line.append(tag, text);
      panel.append(line);
    }
    document.body.style.paddingBottom = '260px';
    document.body.append(panel);
  })()`);
  await sleep(300);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr8-console-states.png"), Buffer.from(shot.data, "base64"));
  console.log(JSON.stringify(logs, null, 2));
  console.log(await page.evaluate("document.querySelector('section[aria-busy]')?.innerText.slice(0, 400)"));
} finally {
  await close(chrome);
  await sleep(1000);
}
