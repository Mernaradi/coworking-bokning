import jwt from 'jsonwebtoken'
import { Server } from 'socket.io'
import { config } from './env.js'
import logger from './logger.js'

let io = null

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: '*' } })

  // Bara inloggade får ansluta: klienten skickar sin JWT i auth.token
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('Token saknas'))

    try {
      socket.user = jwt.verify(token, config.jwtSecret)
      next()
    } catch {
      next(new Error('Ogiltig token'))
    }
  })

  io.on('connection', (socket) => {
    const { userId, username, role } = socket.user

    // Varje användare får ett eget "rum" så att notiser bara går till rätt person
    socket.join(`user:${userId}`)
    if (role === 'Admin') socket.join('admins')

    logger.info(`Realtidsanslutning öppnad för ${username}`)
    socket.on('disconnect', () => logger.info(`Realtidsanslutning stängd för ${username}`))
  })
}

// Skickar en notis till bokningens ägare och till alla admins
export function notifyBookingChange(event, booking, message) {
  if (!io) return

  const ownerId = booking.userId?._id ?? booking.userId
  io.to(`user:${ownerId}`).to('admins').emit(event, {
    message,
    booking,
    timestamp: new Date().toISOString(),
  })
}
