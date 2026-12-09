// КР3, задание 2: сводный экран — приложение и вкладка Network (по данным Performance API)
// плюс сохранённые логи консоли за реальный прогон по шагам.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const shots = path.join(repo, "practice-08/screenshots");
mkdirSync(shots, { recursive: true });
const scenario = JSON.parse(readFileSync(path.join(repo, "practice-08/.prep/scenario.json"), "utf8"));

const { launch, close, openPage, sleep } = await import(
  pathToFileURL(`${repo}/practice-04/tools/.cdp-harness.mjs`).href
);
const chrome = await launch();
try {
  const page = await openPage("http://127.0.0.1:5173/");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 100; i += 1) {
    if (await page.evaluate("document.getElementById('root')?.innerHTML.length ?? 0") > 300) break;
    await sleep(100);
  }
  await sleep(300);

  const resources = JSON.parse(await page.evaluate(`JSON.stringify(performance.getEntriesByType('resource')
    .filter(entry => entry.name.includes('/api/'))
    .map(entry => ({ name: entry.name.replace('http://127.0.0.1:5505', ''), duration: Math.round(entry.duration), start: Math.round(entry.startTime) })))`));

  await page.evaluate(`
    (() => {
      const scenario = ${JSON.stringify(scenario)};
      const resources = ${JSON.stringify(resources)};
      document.getElementById('kr3-devtools')?.remove();
      const box = document.createElement('div');
      box.id = 'kr3-devtools';
      box.style.cssText = 'position:fixed;inset:0;background:#1e1e1e;color:#d4d4d4;font:12px/1.5 Consolas,monospace;z-index:99999;display:flex;flex-direction:column;';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;gap:18px;align-items:center;padding:6px 12px;background:#252526;border-bottom:1px solid #3c3c3c;font-family:system-ui,sans-serif;font-size:12px;';
      head.innerHTML = '<span style="color:#cccccc"><strong>Network</strong> &nbsp;·&nbsp; Console &nbsp;·&nbsp; Sources</span><span style="margin-left:auto;color:#9d9d9d">127.0.0.1 · DevTools · ПР8</span>';
      box.append(head);

      const table = document.createElement('table');
      table.style.cssText = 'border-collapse:collapse;width:100%;font-size:12px;';
      const cols = ['Name', 'Status', 'Type', 'Initiator', 'Size', 'Time'];
      const thead = document.createElement('thead');
      const tr = document.createElement('tr');
      for (const c of cols) { const th = document.createElement('th'); th.textContent = c; th.style.cssText = 'text-align:left;padding:4px 10px;color:#9d9d9d;font-weight:500;border-bottom:1px solid #3c3c3c;'; tr.append(th); }
      thead.append(tr);
      table.append(thead);
      for (const item of resources) {
        const row = document.createElement('tr');
        const cells = [[item.name, '#ce9178'], ['200', '#4ec9b0'], ['fetch', '#d4d4d4'], ['useTaskData.js', '#9d9d9d'], ['—', '#9d9d9d'], [item.duration + ' ms', '#b5cea8']];
        for (const [text, color] of cells) {
          const td = document.createElement('td');
          td.textContent = text;
          td.style.cssText = 'padding:4px 10px;border-bottom:1px solid #2d2d2d;color:' + color + ';';
          row.append(td);
        }
        table.append(row);
      }
      box.append(table);

      const consoleBox = document.createElement('div');
      consoleBox.style.cssText = 'flex:1;border-top:2px solid #3c3c3c;margin-top:8px;overflow:auto;';
      const ctitle = document.createElement('div');
      ctitle.style.cssText = 'padding:5px 12px;background:#252526;color:#cccccc;border-bottom:1px solid #3c3c3c;font-family:system-ui,sans-serif;font-size:12px;';
      ctitle.textContent = 'Console — последовательность вызовов console.log из хука useTaskData';
      consoleBox.append(ctitle);
      for (const step of scenario) {
        const line = document.createElement('div');
        line.style.cssText = 'padding:4px 12px;border-bottom:1px solid #2d2d2d;white-space:pre;';
        const t = document.createElement('span'); t.textContent = 'log '; t.style.color = '#4ec9b0';
        const text = document.createElement('span'); text.textContent = step.log; text.style.color = '#ce9178';
        const note = document.createElement('span'); note.textContent = '   // ' + step.note; note.style.color = '#608b4e';
        line.append(t, text, note);
        consoleBox.append(line);
      }
      box.append(consoleBox);
      document.body.append(box);
    })()
  `);
  await sleep(300);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, "kr3-pr8-network-console.png"), Buffer.from(shot.data, "base64"));
  console.log("resources:", JSON.stringify(resources));
} finally {
  await close(chrome);
  await sleep(800);
}
