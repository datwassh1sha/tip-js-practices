// Запускает реальные команды и сохраняет их вывод в текстовые файлы для скриншотов.
// Usage: node record.mjs <id>
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

const repo = "C:/МИРЭА/2 семестр/ТИП/tip-js-practices";
const prep = path.join(repo, "practice-10", ".prep");
const practice = path.join(repo, "practice-10");
const node = "C:/Program Files/nodejs/node.exe";
const id = process.argv[2];

const runs = {
  "10-curl": [
    { cwd: practice, cmd: [node, "--env-file-if-exists=.env", "src/server.js"], background: true },
    { wait: 1200 },
    {
      cwd: prep,
      cmd: [
        "powershell",
        "-NoProfile",
        "-Command",
        "$ErrorActionPreference='SilentlyContinue'; " +
          "Write-Output 'PS> curl.exe -i -X POST http://127.0.0.1:5505/api/tasks -H \"Content-Type: application/json\" --data-binary \"@task.json\"'; " +
          "curl.exe -s -i -X POST http://127.0.0.1:5505/api/tasks -H 'Content-Type: application/json' --data-binary '@task.json'; Write-Output ''; " +
          "Write-Output 'PS> curl.exe -i -X PATCH http://127.0.0.1:5505/api/tasks/35 -H \"Content-Type: application/json\" --data-binary \"@patch.json\"'; " +
          "curl.exe -s -i -X PATCH http://127.0.0.1:5505/api/tasks/35 -H 'Content-Type: application/json' --data-binary '@patch.json'; Write-Output ''; " +
          "Write-Output 'PS> curl.exe -i -X DELETE http://127.0.0.1:5505/api/tasks/35'; " +
          "curl.exe -s -i -X DELETE http://127.0.0.1:5505/api/tasks/35; Write-Output ''; " +
          "Write-Output 'PS> curl.exe -s -i http://127.0.0.1:5505/api/tasks/35'; " +
          "curl.exe -s -i http://127.0.0.1:5505/api/tasks/35; Write-Output ''",
      ],
    },
  ],
  "10-tests": [
    {
      cwd: practice,
      cmd: [
        "powershell",
        "-NoProfile",
        "-Command",
        "Write-Output 'PS> npm.cmd test'; npm.cmd test 2>&1 | Select-Object -Last 9",
      ],
    },
  ],
};

const steps = runs[id];
if (!steps) {
  console.error("unknown id", id);
  process.exit(1);
}
const chunks = [];
let server = null;
try {
  for (const step of steps) {
    if (step.wait) {
      await new Promise((resolve) => setTimeout(resolve, step.wait));
      continue;
    }
    if (step.background) {
      const { spawn } = await import("node:child_process");
      server = spawn(step.cmd[0], step.cmd.slice(1), { cwd: step.cwd, stdio: "ignore" });
      continue;
    }
    try {
      const out = execFileSync(step.cmd[0], step.cmd.slice(1), {
        cwd: step.cwd,
        encoding: "utf8",
        timeout: 180000,
      });
      chunks.push(out);
    } catch (error) {
      chunks.push(String(error.stdout ?? "") + String(error.stderr ?? ""));
    }
  }
} finally {
  if (server) {
    server.kill();
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}
const text = chunks.join("").replace(/\r\n/g, "\n");
writeFileSync(path.join(prep, `${id}.txt`), text, "utf8");
console.log(text);
