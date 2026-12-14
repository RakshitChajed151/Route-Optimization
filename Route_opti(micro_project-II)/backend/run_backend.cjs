const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function findPython() {
  const candidates = [
    "C:\\Program Files\\Python313\\python.exe",
    "python",
    "python3",
  ];

  for (const bin of candidates) {
    if (path.isAbsolute(bin) && !fs.existsSync(bin)) {
      continue;
    }
    const probe = spawnSync(bin, ["-c", "import fastapi, uvicorn"], {
      stdio: "ignore",
    });
    if (probe.status === 0) {
      return bin;
    }
  }
  return null;
}

const pythonBin = findPython();
if (!pythonBin) {
  console.error(
    "Could not locate a Python interpreter with fastapi and uvicorn installed."
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const child = spawn(pythonBin, args.length > 0 ? args : ["main.py"], {
  cwd: __dirname,
  stdio: "inherit",
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (!child.killed) {
      child.kill(sig);
    }
  });
}

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
