const path = require("path");
const { spawn } = require("child_process");

const port = Number(process.env.PORT || 4000);
const apiUrl = `http://127.0.0.1:${port}/api/health`;

async function isApiAlreadyRunning() {
  try {
    const response = await fetch(apiUrl, { signal: AbortSignal.timeout(1000) });
    if (!response.ok) return false;
    const health = await response.json();
    return health?.service === "elektromart-api";
  } catch {
    return false;
  }
}

function waitForShutdown() {
  return new Promise((resolve) => {
    const keepAlive = setInterval(() => {}, 60_000);
    const shutdown = () => {
      clearInterval(keepAlive);
      resolve();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  });
}

async function main() {
  if (await isApiAlreadyRunning()) {
    console.log(`ElektroMart API sudah berjalan di port ${port}; menggunakan instance yang ada.`);
    await waitForShutdown();
    return;
  }

  const serverDirectory = path.resolve(__dirname, "..");
  const server = spawn(process.execPath, ["--watch", "src/index.js"], {
    cwd: serverDirectory,
    env: process.env,
    stdio: "inherit",
  });

  const forwardSignal = (signal) => {
    if (server.exitCode === null && !server.killed) server.kill(signal);
  };
  process.once("SIGINT", () => forwardSignal("SIGINT"));
  process.once("SIGTERM", () => forwardSignal("SIGTERM"));

  const exitCode = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("exit", (code, signal) => {
      if (signal) {
        resolve(1);
        return;
      }
      resolve(code ?? 1);
    });
  });
  process.exitCode = exitCode;
}

main().catch((error) => {
  console.error("API development server gagal dijalankan:", error);
  process.exitCode = 1;
});
