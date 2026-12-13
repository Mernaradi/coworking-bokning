import { config } from "./config/env.js";
import http from "node:http";
import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import logger from "./config/logger.js";
import { connectRedis, disconnectRedis } from "./config/redis.js";
import { initSocket } from "./config/socket.js";
import { seedDatabase } from "./utils/seed.js";

// Startar alla delar av backend-systemet.
async function start() {
  // Ansluter till databasen och Redis.
  await connectDatabase();
  connectRedis();

  // Skapar ett admin-konto och exempelrum om de saknas.
  await seedDatabase();

  // Skapar en HTTP-server som Express och Socket.IO använder tillsammans.
  const server = http.createServer(app);
  initSocket(server);

  // Startar servern på den angivna porten.
  server.listen(config.port, () => {
    logger.info(`Servern körs på http://localhost:${config.port}`);
  });

  // Stänger ner servern och anslutningarna på ett kontrollerat sätt.
  async function shutdown(signal) {
    logger.info(`${signal} mottagen – stänger ner servern`);
    server.close();
    await disconnectRedis();
    await disconnectDatabase();
    process.exit(0);
  }

  // Kör shutdown när servern får en signal om att stängas ner.
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// Fångar fel om servern inte lyckas starta.
start().catch((err) => {
  logger.error(`Servern kunde inte starta: ${err.message}`);
  process.exit(1);
});
