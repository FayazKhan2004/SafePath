module.exports = {
  apps: [
    {
      name: "smart-guardian-api",
      script: "src/server.js",
      instances: "max",
      exec_mode: "cluster",
      env: {
        NODE_ENV: "development",
        PORT: 3000
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3000
      },
      log_file: "logs/combined.log",
      out_file: "logs/out.log",
      error_file: "logs/error.log",
      time: true,
      max_memory_restart: "500M",
      node_args: "--max-old-space-size=4096"
    }
  ]
};
