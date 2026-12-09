import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDatabaseConnected } from './config/database.js'
import { isCacheConnected } from './config/redis.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { requestLogger } from './middleware/requestLogger.js'
import authRoutes from './routes/authRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import roomRoutes from './routes/roomRoutes.js'
import userRoutes from './routes/userRoutes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()

// Render ligger bakom en proxy – behövs för att få rätt IP-adress i loggarna
app.set('trust proxy', 1)

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: ["'self'", 'ws:', 'wss:'],
        upgradeInsecureRequests: null,
      },
    },
  }),
)
app.use(cors())
app.use(requestLogger)
app.use(express.json({ limit: '10kb' }))

// Testsidan i mappen public
app.use(express.static(path.join(__dirname, '..', 'public')))

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    database: isDatabaseConnected() ? 'ansluten' : 'inte ansluten',
    cache: isCacheConnected() ? 'ansluten' : 'avstängd',
  })
})

app.use('/', authRoutes)
app.use('/rooms', roomRoutes)
app.use('/bookings', bookingRoutes)
app.use('/users', userRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
