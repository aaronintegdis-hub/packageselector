import { createApp } from "./app";

const parsePort = (): number => {
  const envPort = Number(process.env.PORT);
  if (!Number.isNaN(envPort) && envPort > 0) {
    return envPort;
  }

  const portFlagIndex = process.argv.findIndex((arg) => arg === "--port");
  if (portFlagIndex >= 0) {
    const fromArg = Number(process.argv[portFlagIndex + 1]);
    if (!Number.isNaN(fromArg) && fromArg > 0) {
      return fromArg;
    }
  }

  return 3000;
};

const startServer = () => {
  const app = createApp();
  const port = parsePort();
  const server = app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      // eslint-disable-next-line no-console
      console.log("Server closed");
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

startServer();
