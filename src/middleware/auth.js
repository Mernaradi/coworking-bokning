import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'

// Kontrollerar JWT i headern "Authorization: Bearer <token>" och lägger användaren i req.user
export async function authenticate(req, res, next) {
  const header = req.headers.authorization

  if (!header?.startsWith('Bearer ')) {
    throw new AppError(401, 'Du måste vara inloggad. Skicka med headern Authorization: Bearer <token>.')
  }

  let payload
  try {
    payload = jwt.verify(header.slice(7), config.jwtSecret)
  } catch {
    throw new AppError(401, 'Ogiltig eller utgången token. Logga in igen.')
  }

  // Rollen hämtas från databasen, så en borttagen användare kan inte fortsätta med en gammal token
  const user = await User.findById(payload.userId)
  if (!user) throw new AppError(401, 'Användaren finns inte längre.')

  req.user = { id: user._id.toString(), username: user.username, role: user.role }
  next()
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'Admin') {
    throw new AppError(403, 'Endast admin har behörighet till detta.')
  }
  next()
}
