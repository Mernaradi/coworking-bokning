import dotenv from 'dotenv'

dotenv.config({ quiet: true })

const isProduction = process.env.NODE_ENV === 'production'

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET måste vara satt i produktion')
}

export const config = {
  isProduction,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI,
  redisUrl: process.env.REDIS_URL,
  jwtSecret: process.env.JWT_SECRET || 'lokal-utvecklingsnyckel',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  // Lokalt skapas en testadmin automatiskt. I produktion måste dessa sättas själv.
  adminUsername: process.env.ADMIN_USERNAME || (isProduction ? null : 'admin'),
  adminPassword: process.env.ADMIN_PASSWORD || (isProduction ? null : 'admin123'),
}
