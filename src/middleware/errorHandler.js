import logger from '../config/logger.js'
import { AppError } from '../utils/AppError.js'

export function notFound(req, res, next) {
  next(new AppError(404, `Rutten ${req.method} ${req.originalUrl} finns inte.`))
}

// Alla fel hamnar här och får ett enhetligt svar: { "error": "..." }
export function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500
  let message = err.message

  if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Ogiltig JSON i förfrågan.'
  } else if (err.name === 'CastError') {
    status = 400
    message = 'Ogiltigt id.'
  } else if (err.name === 'ValidationError') {
    status = 400
    message = Object.values(err.errors).map((e) => e.message).join(' ')
  } else if (err.code === 11000) {
    status = 409
    message = 'Det finns redan en post med det värdet.'
  }

  if (status >= 500) {
    logger.error(err)
    message = 'Något gick fel på servern. Försök igen senare.'
  } else {
    logger.warn(`${req.method} ${req.originalUrl} → ${status}: ${message}`)
  }

  res.status(status).json({ error: message })
}
