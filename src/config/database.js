import mongoose from "mongoose";
import { config } from "./env.js";
import logger from "./logger.js";

// Sparar den tillfälliga databasen om en sådan startas.
let memoryServer = null;

// Ansluter till MongoDB.
export async function connectDatabase() {
  let uri = config.mongoUri;

  // Om ingen databasadress finns startas en tillfällig databas lokalt.
  if (!uri) {
    // I produktion måste en riktig databasadress anges.
    if (config.isProduction)
      throw new Error("MONGODB_URI måste vara satt i produktion");

    // Startar en tillfällig MongoDB-databas i minnet.
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();

    // Loggar en varning eftersom informationen försvinner vid omstart.
    logger.warn(
      "MONGODB_URI saknas – använder en tillfällig databas i minnet (data försvinner vid omstart)",
    );
  }

  // Ansluter till databasen med hjälp av Mongoose.
  await mongoose.connect(uri);
  logger.info("Ansluten till MongoDB");
}

// Kontrollerar om MongoDB är ansluten.
export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

// Kopplar ner databasen och stoppar eventuell tillfällig databas.
export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
