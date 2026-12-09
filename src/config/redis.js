import { createClient } from 'redis'
import { config } from './env.js'
import logger from './logger.js'

let client = null

// Redis är en cache: om den saknas eller är nere fungerar API:t ändå, bara utan cache
export function connectRedis() {
  if (!config.redisUrl) {
    logger.warn('REDIS_URL saknas – caching är avstängd')
    return
  }

  client = createClient({
    url: config.redisUrl,
    socket: { reconnectStrategy: (retries) => Math.min(retries * 500, 5000) },
  })

  client.on('ready', () => logger.info('Ansluten till Redis'))
  client.on('error', (err) => logger.error(`Redis-fel: ${err.message}`))

  client.connect().catch((err) => logger.error(`Kunde inte ansluta till Redis: ${err.message}`))
}

export function isCacheConnected() {
  return Boolean(client?.isReady)
}

export async function getCache(key) {
  if (!isCacheConnected()) return null
  try {
    const value = await client.get(key)
    return value ? JSON.parse(value) : null
  } catch (err) {
    logger.warn(`Kunde inte läsa från cache: ${err.message}`)
    return null
  }
}

export async function setCache(key, value, ttlSeconds = 60) {
  if (!isCacheConnected()) return
  try {
    await client.setEx(key, ttlSeconds, JSON.stringify(value))
  } catch (err) {
    logger.warn(`Kunde inte skriva till cache: ${err.message}`)
  }
}

export async function deleteCache(key) {
  if (!isCacheConnected()) return
  try {
    await client.del(key)
  } catch (err) {
    logger.warn(`Kunde inte rensa cache: ${err.message}`)
  }
}

export async function disconnectRedis() {
  if (client?.isOpen) await client.close()
}
