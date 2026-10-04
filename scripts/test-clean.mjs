import { spawnSync } from "node:child_process";
const result = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
  stdio: "inherit", env: { ...process.env, PASTIGARE_CLEAN_TEST: "1" },
});
process.exit(result.status ?? 1);
