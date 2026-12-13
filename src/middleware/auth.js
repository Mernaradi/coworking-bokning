import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";

// Kontrollerar JWT-token och identifierar användaren.
export async function authenticate(req, res, next) {
  // Hämtar Authorization-headern från förfrågan.
  const header = req.headers.authorization;

  // Kontrollerar att token skickas med i rätt format.
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(
      401,
      "Du måste vara inloggad. Skicka med headern Authorization: Bearer <token>.",
    );
  }

  let payload;

  // Kontrollerar att token är giltig och inte har gått ut.
  try {
    payload = jwt.verify(header.slice(7), config.jwtSecret);
  } catch {
    throw new AppError(401, "Ogiltig eller utgången token. Logga in igen.");
  }

  // Hämtar användaren från databasen.
  // En borttagen användare ska inte kunna använda en gammal token.
  const user = await User.findById(payload.userId);
  if (!user) throw new AppError(401, "Användaren finns inte längre.");

  // Sparar användarens information så att nästa funktion kan använda den.
  req.user = {
    id: user._id.toString(),
    username: user.username,
    role: user.role,
  };

  // Släpper vidare förfrågan till nästa steg.
  next();
}

// Kontrollerar att den inloggade användaren är administratör.
export function requireAdmin(req, res, next) {
  if (req.user.role !== "Admin") {
    throw new AppError(403, "Endast admin har behörighet till detta.");
  }

  // Släpper vidare förfrågan om användaren är administratör.
  next();
}
