import logger from '../config/logger.js'
import { notifyBookingChange } from '../config/socket.js'
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { AppError } from '../utils/AppError.js'

const POPULATE_ROOM = { path: 'roomId', select: 'name type capacity' }
const POPULATE_USER = { path: 'userId', select: 'username' }

function formatTime(date) {
  return date.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short', timeStyle: 'short' })
}

function describeBooking(booking) {
  return `${booking.roomId.name}, ${formatTime(booking.startTime)}–${formatTime(booking.endTime)}`
}

// Gör om start- och sluttid till datum och kontrollerar att de är rimliga
function parseTimes(startTime, endTime) {
  const start = new Date(startTime)
  const end = new Date(endTime)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError(400, 'Ogiltigt datum. Använd formatet 2026-12-10T09:00:00Z.')
  }
  if (end <= start) {
    throw new AppError(400, 'Sluttiden måste vara efter starttiden.')
  }
  if (start < new Date()) {
    throw new AppError(400, 'Det går inte att boka en tid som redan har passerat.')
  }

  return { start, end }
}

// Två bokningar krockar om den ena börjar innan den andra slutar och slutar efter att den andra börjat
async function assertRoomIsFree(roomId, start, end, ignoreBookingId = null) {
  const conflict = await Booking.exists({
    roomId,
    _id: { $ne: ignoreBookingId },
    startTime: { $lt: end },
    endTime: { $gt: start },
  })

  if (conflict) {
    throw new AppError(409, 'Rummet är redan bokat under den tiden. Välj en annan tid eller ett annat rum.')
  }
}

async function findRoom(roomId) {
  const room = await Room.findById(roomId)
  if (!room) throw new AppError(404, 'Rummet finns inte.')
  return room
}

// Bara den som skapade bokningen eller en admin får ändra eller ta bort den
async function findOwnBooking(req) {
  const booking = await Booking.findById(req.params.id)
  if (!booking) throw new AppError(404, 'Bokningen finns inte.')

  const isOwner = booking.userId.toString() === req.user.id
  if (!isOwner && req.user.role !== 'Admin') {
    throw new AppError(403, 'Du kan bara ändra dina egna bokningar.')
  }

  return booking
}

// POST /bookings
export async function createBooking(req, res) {
  const { roomId, startTime, endTime } = req.body ?? {}
  if (!roomId || !startTime || !endTime) {
    throw new AppError(400, 'roomId, startTime och endTime krävs.')
  }

  await findRoom(roomId)
  const { start, end } = parseTimes(startTime, endTime)
  await assertRoomIsFree(roomId, start, end)

  const booking = await Booking.create({ roomId, userId: req.user.id, startTime: start, endTime: end })
  await booking.populate([POPULATE_ROOM, POPULATE_USER])

  const message = `Ny bokning: ${describeBooking(booking)}`
  notifyBookingChange('booking:created', booking, message)
  logger.info(`${req.user.username} bokade ${describeBooking(booking)}`)

  res.status(201).json({ message: 'Bokningen har skapats.', booking })
}

// GET /bookings – användare ser sina egna, admin ser alla
export async function getBookings(req, res) {
  const filter = req.user.role === 'Admin' ? {} : { userId: req.user.id }
  const bookings = await Booking.find(filter).sort({ startTime: 1 }).populate([POPULATE_ROOM, POPULATE_USER])

  res.json(bookings)
}

// PUT /bookings/:id – det man inte skickar med behåller sitt gamla värde
export async function updateBooking(req, res) {
  const booking = await findOwnBooking(req)
  const { roomId, startTime, endTime } = req.body ?? {}

  if (!roomId && !startTime && !endTime) {
    throw new AppError(400, 'Skicka med minst ett fält att ändra: roomId, startTime eller endTime.')
  }

  const newRoomId = roomId ?? booking.roomId
  if (roomId) await findRoom(roomId)

  const { start, end } = parseTimes(startTime ?? booking.startTime, endTime ?? booking.endTime)
  await assertRoomIsFree(newRoomId, start, end, booking._id)

  booking.roomId = newRoomId
  booking.startTime = start
  booking.endTime = end
  await booking.save()
  await booking.populate([POPULATE_ROOM, POPULATE_USER])

  const message = `Bokningen ändrades av ${req.user.username}: ${describeBooking(booking)}`
  notifyBookingChange('booking:updated', booking, message)
  logger.info(`${req.user.username} ändrade bokning ${booking._id}`)

  res.json({ message: 'Bokningen har uppdaterats.', booking })
}

// DELETE /bookings/:id
export async function deleteBooking(req, res) {
  const booking = await findOwnBooking(req)
  await booking.populate([POPULATE_ROOM, POPULATE_USER])
  await booking.deleteOne()

  const message = `Bokningen togs bort av ${req.user.username}: ${describeBooking(booking)}`
  notifyBookingChange('booking:deleted', booking, message)
  logger.info(`${req.user.username} tog bort bokning ${booking._id}`)

  res.json({ message: 'Bokningen har tagits bort.' })
}
