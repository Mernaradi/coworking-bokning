import { config } from './config/env.js'
import http from 'node:http'
import app from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import logger from './config/logger.js'
import { connectRedis, disconnectRedis } from './config/redis.js'
import { initSocket } from './config/socket.js'
import { seedDatabase } from './utils/seed.js'

async function start() {
  await connectDatabase()
  connectRedis()
  await seedDatabase()

  // Express och socket.io delar samma HTTP-server
  const server = http.createServer(app)
  initSocket(server)

  server.listen(config.port, () => {
    logger.info(`Servern körs på http://localhost:${config.port}`)
  })

  async function shutdown(signal) {
    logger.info(`${signal} mottagen – stänger ner servern`)
    server.close()
    await disconnectRedis()
    await disconnectDatabase()
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

start().catch((err) => {
  logger.error(`Servern kunde inte starta: ${err.message}`)
  process.exit(1)
})
