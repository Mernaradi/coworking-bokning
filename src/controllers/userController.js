import logger from '../config/logger.js'
import Booking from '../models/Booking.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'

// GET /users (admin) – alla användare med deras bokningar
export async function getUsers(req, res) {
  const users = await User.find().sort({ username: 1 }).lean()
  const bookings = await Booking.find().sort({ startTime: 1 }).populate('roomId', 'name').lean()

  const result = users.map(({ password, __v, ...user }) => ({
    ...user,
    bookings: bookings.filter((booking) => booking.userId.toString() === user._id.toString()),
  }))

  res.json(result)
}

// DELETE /users/:id (admin) – användarens bokningar tas också bort
export async function deleteUser(req, res) {
  if (req.params.id === req.user.id) {
    throw new AppError(400, 'Du kan inte ta bort ditt eget konto.')
  }

  const user = await User.findByIdAndDelete(req.params.id)
  if (!user) throw new AppError(404, 'Användaren finns inte.')

  const { deletedCount } = await Booking.deleteMany({ userId: user._id })

  logger.info(`${req.user.username} tog bort användaren ${user.username} och ${deletedCount} bokningar`)
  res.json({ message: 'Användaren har tagits bort.', deletedBookings: deletedCount })
}
