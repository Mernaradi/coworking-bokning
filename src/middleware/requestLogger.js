import logger from '../config/logger.js'

// Loggar varje anrop: metod, adress, statuskod och hur lång tid det tog
export function requestLogger(req, res, next) {
  const start = Date.now()

  res.on('finish', () => {
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`)
  })

  next()
}
