import { createClient } from "redis";
import { config } from "./env.js";
import logger from "./logger.js";

// Håller Redis-anslutningen.
let client = null;

// Ansluter till Redis om en adress finns angiven.
export function connectRedis() {
  // Om Redis saknas fungerar API:t ändå, men utan cache.
  if (!config.redisUrl) {
    logger.warn("REDIS_URL saknas – caching är avstängd");
    return;
  }

  // Skapar en anslutning till Redis.
  client = createClient({
    url: config.redisUrl,
    socket: { reconnectStrategy: (retries) => Math.min(retries * 500, 5000) },
  });

  // Loggar när Redis är redo och om något fel uppstår.
  client.on("ready", () => logger.info("Ansluten till Redis"));
  client.on("error", (err) => logger.error(`Redis-fel: ${err.message}`));

  // Försöker ansluta till Redis.
  client
    .connect()
    .catch((err) =>
      logger.error(`Kunde inte ansluta till Redis: ${err.message}`),
    );
}

// Kontrollerar om Redis är anslutet och redo att användas.
export function isCacheConnected() {
  return Boolean(client?.isReady);
}

// Hämtar information från Redis.
export async function getCache(key) {
  if (!isCacheConnected()) return null;
  try {
    const value = await client.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    logger.warn(`Kunde inte läsa från cache: ${err.message}`);
    return null;
  }
}

// Sparar information i Redis under en bestämd tid.
export async function setCache(key, value, ttlSeconds = 60) {
  if (!isCacheConnected()) return;
  try {
    await client.setEx(key, ttlSeconds, JSON.stringify(value));
  } catch (err) {
    logger.warn(`Kunde inte skriva till cache: ${err.message}`);
  }
}

// Tar bort information från Redis.
export async function deleteCache(key) {
  if (!isCacheConnected()) return;
  try {
    await client.del(key);
  } catch (err) {
    logger.warn(`Kunde inte rensa cache: ${err.message}`);
  }
}

// Stänger Redis-anslutningen när servern avslutas.
export async function disconnectRedis() {
  if (client?.isOpen) await client.close();
}
