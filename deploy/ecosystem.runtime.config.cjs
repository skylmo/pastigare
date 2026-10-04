module.exports = {
  apps: [{
    name: "pastigare",
    cwd: __dirname,
    script: "start.cjs",
    interpreter: "node",
    exec_mode: "fork",
    instances: 1,
    autorestart: true,
    restart_delay: 3000,
    max_memory_restart: "750M",
    time: true,
    env: { NODE_ENV: "production" },
  }],
};
