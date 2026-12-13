
import dotenv from 'dotenv'

// Läser in miljövariabler från .env-filen.
dotenv.config({ quiet: true })

// Kontrollerar om systemet körs i produktion.
const isProduction = process.env.NODE_ENV === 'production'

// Säkerställer att en hemlig JWT-nyckel finns i produktion.
if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET måste vara satt i produktion')
}

// Samlar projektets inställningar på ett ställe.
export const config = {
  isProduction,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI,
  redisUrl: process.env.REDIS_URL,
  jwtSecret: process.env.JWT_SECRET || 'lokal-utvecklingsnyckel',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',

  // Lokalt skapas en testadmin automatiskt.
  // I produktion måste administratörens uppgifter anges separat.
  adminUsername: process.env.ADMIN_USERNAME || (isProduction ? null : 'admin'),
  adminPassword: process.env.ADMIN_PASSWORD || (isProduction ? null : 'admin123'),
}
