import logger from "../config/logger.js";

// Loggar varje anrop: metod, adress, statuskod och svarstid.
export function requestLogger(req, res, next) {
  // Sparar tidpunkten när förfrågan börjar.
  const start = Date.now();

  // Körs när servern har skickat klart sitt svar.
  res.on("finish", () => {
    // Loggar metod, adress, statuskod och hur lång tid anropet tog.
    logger.info(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`,
    );
  });

  // Skickar förfrågan vidare till nästa steg.
  next();
}
