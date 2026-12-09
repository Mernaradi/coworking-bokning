import winston from 'winston'
import { config } from './env.js'

const { combine, timestamp, printf, colorize, errors, json } = winston.format

const readableFormat = printf(({ level, message, timestamp, stack }) => `${timestamp} ${level}: ${stack || message}`)

// Loggar till terminalen och till filerna logs/error.log (bara fel) och logs/combined.log (allt)
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true })),
  transports: [
    new winston.transports.Console({
      format: config.isProduction ? readableFormat : combine(colorize(), readableFormat),
    }),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error', format: json() }),
    new winston.transports.File({ filename: 'logs/combined.log', format: json() }),
  ],
})

export default logger
