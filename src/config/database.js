import mongoose from 'mongoose'
import { config } from './env.js'
import logger from './logger.js'

let memoryServer = null

export async function connectDatabase() {
  let uri = config.mongoUri

  // Utan MONGODB_URI startas en tillfällig databas i minnet, så att projektet kan köras lokalt direkt
  if (!uri) {
    if (config.isProduction) throw new Error('MONGODB_URI måste vara satt i produktion')

    const { MongoMemoryServer } = await import('mongodb-memory-server-core')
    memoryServer = await MongoMemoryServer.create()
    uri = memoryServer.getUri()
    logger.warn('MONGODB_URI saknas – använder en tillfällig databas i minnet (data försvinner vid omstart)')
  }

  await mongoose.connect(uri)
  logger.info('Ansluten till MongoDB')
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
  if (memoryServer) await memoryServer.stop()
}
