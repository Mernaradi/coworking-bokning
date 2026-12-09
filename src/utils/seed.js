import bcrypt from 'bcrypt'
import { config } from '../config/env.js'
import logger from '../config/logger.js'
import Room from '../models/Room.js'
import User from '../models/User.js'

const defaultRooms = [
  { name: 'Konferensrum Ekeby', capacity: 12, type: 'conference' },
  { name: 'Konferensrum Lindö', capacity: 6, type: 'conference' },
  { name: 'Fokusrum', capacity: 2, type: 'workspace' },
  { name: 'Arbetsplats 1', capacity: 1, type: 'workspace' },
  { name: 'Arbetsplats 2', capacity: 1, type: 'workspace' },
]

// Skapar en admin och några rum om de inte redan finns
export async function seedDatabase() {
  const { adminUsername, adminPassword } = config

  if (adminUsername && adminPassword) {
    const adminExists = await User.exists({ username: adminUsername })
    if (!adminExists) {
      const password = await bcrypt.hash(adminPassword, 10)
      await User.create({ username: adminUsername, password, role: 'Admin' })
      logger.info(`Admin-kontot "${adminUsername}" skapades`)
    }
  }

  if ((await Room.countDocuments()) === 0) {
    await Room.insertMany(defaultRooms)
    logger.info(`${defaultRooms.length} rum skapades`)
  }
}
