import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import logger from '../config/logger.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const MIN_PASSWORD_LENGTH = 6

function validateCredentials(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string') {
    throw new AppError(400, 'Användarnamn och lösenord krävs.')
  }
  if (!USERNAME_PATTERN.test(username.trim())) {
    throw new AppError(400, 'Användarnamnet ska vara 3–30 tecken och får bara innehålla bokstäver a–z, siffror, _ . och -.')
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(400, `Lösenordet måste vara minst ${MIN_PASSWORD_LENGTH} tecken.`)
  }
}

// POST /register
export async function register(req, res) {
  const { username, password } = req.body ?? {}
  validateCredentials(username, password)

  const name = username.trim()
  if (await User.exists({ username: name })) {
    throw new AppError(409, 'Användarnamnet är redan taget.')
  }

  // Lösenordet sparas aldrig i klartext, bara som en bcrypt-hash
  const hashedPassword = await bcrypt.hash(password, 10)
  const user = await User.create({ username: name, password: hashedPassword })

  logger.info(`Ny användare registrerad: ${user.username}`)
  res.status(201).json({ message: 'Kontot har skapats.', user })
}

// POST /login
export async function login(req, res) {
  const { username, password } = req.body ?? {}

  if (typeof username !== 'string' || typeof password !== 'string') {
    throw new AppError(400, 'Användarnamn och lösenord krävs.')
  }

  const user = await User.findOne({ username: username.trim() }).select('+password')
  const passwordMatches = user ? await bcrypt.compare(password, user.password) : false

  // Samma meddelande oavsett vad som var fel, så att ingen kan gissa vilka användarnamn som finns
  if (!passwordMatches) {
    throw new AppError(401, 'Fel användarnamn eller lösenord.')
  }

  const token = jwt.sign({ userId: user._id, username: user.username, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  })

  logger.info(`${user.username} loggade in`)
  res.json({ message: 'Inloggningen lyckades.', token, user })
}
