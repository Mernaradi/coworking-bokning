import winston from "winston";
import { config } from "./env.js";

// Hämtar funktioner för att formatera loggmeddelanden.
const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// Bestämmer hur loggarna ska visas i terminalen.
const readableFormat = printf(
  ({ level, message, timestamp, stack }) =>
    `${timestamp} ${level}: ${stack || message}`,
);

// Skapar en logger som skriver till terminalen och loggfiler.
const logger = winston.createLogger({
  // Bestämmer vilka loggnivåer som ska registreras.
  level: process.env.LOG_LEVEL || "info",

  // Lägger till tidsstämpel och information om eventuella fel.
  format: combine(
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    errors({ stack: true }),
  ),

  transports: [
    // Visar loggar i terminalen.
    new winston.transports.Console({
      format: config.isProduction
        ? readableFormat
        : combine(colorize(), readableFormat),
    }),

    // Sparar endast felmeddelanden i error.log.
    new winston.transports.File({
      filename: "logs/error.log",
      level: "error",
      format: json(),
    }),

    // Sparar alla loggmeddelanden i combined.log.
    new winston.transports.File({
      filename: "logs/combined.log",
      format: json(),
    }),
  ],
});

// Gör logger tillgänglig för andra filer.
export default logger;
