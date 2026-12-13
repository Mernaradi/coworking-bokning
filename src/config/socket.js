import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { config } from "./env.js";
import logger from "./logger.js";

// Håller Socket.IO-servern.
let io = null;

// Startar Socket.IO och kopplar den till HTTP-servern.
export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: "*" } });

  // Kontrollerar att användaren har en giltig JWT innan anslutning.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Token saknas"));

    try {
      socket.user = jwt.verify(token, config.jwtSecret);
      next();
    } catch {
      next(new Error("Ogiltig token"));
    }
  });

  // Körs när en användare ansluter.
  socket.on("connection", (socket) => {
    const { userId, username, role } = socket.user;

    // Varje användare får ett eget rum för sina notiser.
    socket.join(`user:${userId}`);

    // Administratörer ansluts även till administratörernas rum.
    if (role === "Admin") socket.join("admins");

    logger.info(`Realtidsanslutning öppnad för ${username}`);

    // Loggar när användaren kopplar från.
    socket.on("disconnect", () =>
      logger.info(`Realtidsanslutning stängd för ${username}`),
    );
  });
}

// Skickar en notis till bokningens ägare och alla administratörer.
export function notifyBookingChange(event, booking, message) {
  if (!io) return;

  // Hämtar bokningsägarens ID, oavsett om användaren är ett objekt eller ett ID.
  const ownerId = booking.userId?._id ?? booking.userId;

  // Skickar händelsen till rätt användare och administratörerna.
  io.to(`user:${ownerId}`).to("admins").emit(event, {
    message,
    booking,
    timestamp: new Date().toISOString(),
  });
}
