// index.ts — Intel Hub entry point

import { config } from "./config.js";
import { Engine } from "./engine.js";
import { startServer } from "./web/server.js";

console.log(`
  ██╗███╗   ██╗████████╗███████╗██╗         ██╗  ██╗██╗   ██╗██████╗
  ██║████╗  ██║╚══██╔══╝██╔════╝██║         ██║  ██║██║   ██║██╔══██╗
  ██║██╔██╗ ██║   ██║   █████╗  ██║         ███████║██║   ██║██████╔╝
  ██║██║╚██╗██║   ██║   ██╔══╝  ██║         ██╔══██║██║   ██║██╔══██╗
  ██║██║ ╚████║   ██║   ███████╗███████╗    ██║  ██║╚██████╔╝██████╔╝
  ╚═╝╚═╝  ╚═══╝   ╚═╝   ╚══════╝╚══════╝    ╚═╝  ╚═╝ ╚═════╝ ╚═════╝
  Systematic Intelligence Gathering Toolset
`);

const engine = new Engine();

// Start the web server (returns cleanup fn)
const stopServer = startServer(engine, config.port);

// Start the engine (scheduler + collection pipeline)
engine.start();

function shutdown(signal: string): void {
  console.log(`\n[shutdown] ${signal} received, shutting down...`);
  engine.stop();
  stopServer();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
