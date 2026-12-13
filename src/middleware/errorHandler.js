import logger from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

// Hanterar adresser som inte finns i API:et.
export function notFound(req, res, next) {
  // Skickar vidare ett 404-fel till den centrala felhanteraren.
  next(
    new AppError(404, `Rutten ${req.method} ${req.originalUrl} finns inte.`),
  );
}

// Samlar upp fel och skickar tillbaka ett enhetligt JSON-svar.
export function errorHandler(err, req, res, next) {
  // Använder felobjektets statuskod eller 500 om den saknas.
  let status = err.statusCode || 500;
  let message = err.message;

  // Hanterar felaktig JSON som skickats till API:et.
  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Ogiltig JSON i förfrågan.";

    // Hanterar ID:n som har fel format.
  } else if (err.name === "CastError") {
    status = 400;
    message = "Ogiltigt id.";

    // Hanterar data som inte klarar Mongoose validering.
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(" ");

    // Hanterar försök att skapa värden som redan finns.
  } else if (err.code === 11000) {
    status = 409;
    message = "Det finns redan en post med det värdet.";
  }

  // Loggar interna serverfel och visar ett generellt meddelande.
  if (status >= 500) {
    logger.error(err);
    message = "Något gick fel på servern. Försök igen senare.";

    // Loggar övriga fel som varningar.
  } else {
    logger.warn(`${req.method} ${req.originalUrl} → ${status}: ${message}`);
  }

  // Skickar tillbaka statuskod och felmeddelande till klienten.
  res.status(status).json({ error: message });
}
