import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import logger from "../config/logger.js";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";

// Tillåtna tecken och längd för användarnamn.
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/;

// Lösenordet måste innehålla minst 6 tecken.
const MIN_PASSWORD_LENGTH = 6;

// Kontrollerar att användarnamn och lösenord är giltiga.
function validateCredentials(username, password) {
  if (typeof username !== "string" || typeof password !== "string") {
    throw new AppError(400, "Användarnamn och lösenord krävs.");
  }

  if (!USERNAME_PATTERN.test(username.trim())) {
    throw new AppError(
      400,
      "Användarnamnet ska vara 3–30 tecken och får bara innehålla bokstäver a–z, siffror, _ . och -.",
    );
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      400,
      `Lösenordet måste vara minst ${MIN_PASSWORD_LENGTH} tecken.`,
    );
  }
}

// POST /register – registrerar en ny användare.
export async function register(req, res) {
  // Hämtar användarnamn och lösenord från förfrågan.
  const { username, password } = req.body ?? {};

  // Kontrollerar att uppgifterna följer reglerna.
  validateCredentials(username, password);

  const name = username.trim();

  // Kontrollerar om användarnamnet redan finns.
  if (await User.exists({ username: name })) {
    throw new AppError(409, "Användarnamnet är redan taget.");
  }

  // Hashar lösenordet så att det inte sparas i klartext.
  const hashedPassword = await bcrypt.hash(password, 10);

  // Skapar användaren i databasen.
  const user = await User.create({ username: name, password: hashedPassword });

  // Loggar registreringen och skickar ett svar.
  logger.info(`Ny användare registrerad: ${user.username}`);
  res.status(201).json({ message: "Kontot har skapats.", user });
}

// POST /login – loggar in en befintlig användare.
export async function login(req, res) {
  // Hämtar användarnamn och lösenord.
  const { username, password } = req.body ?? {};

  // Kontrollerar att båda uppgifterna finns.
  if (typeof username !== "string" || typeof password !== "string") {
    throw new AppError(400, "Användarnamn och lösenord krävs.");
  }

  // Hämtar användaren och inkluderar lösenordet för jämförelsen.
  const user = await User.findOne({ username: username.trim() }).select(
    "+password",
  );

  // Jämför det inskrivna lösenordet med den sparade hashningen.
  const passwordMatches = user
    ? await bcrypt.compare(password, user.password)
    : false;

  // Visar samma felmeddelande om användarnamn eller lösenord är fel.
  if (!passwordMatches) {
    throw new AppError(401, "Fel användarnamn eller lösenord.");
  }

  // Skapar en JWT-token som innehåller användarens ID, namn och roll.
  const token = jwt.sign(
    { userId: user._id, username: user.username, role: user.role },
    config.jwtSecret,
    {
      expiresIn: config.jwtExpiresIn,
    },
  );

  // Loggar inloggningen och skickar tillbaka token och användare.
  logger.info(`${user.username} loggade in`);
  res.json({ message: "Inloggningen lyckades.", token, user });
}
