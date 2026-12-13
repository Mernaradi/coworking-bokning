import logger from "../config/logger.js";
import { notifyBookingChange } from "../config/socket.js";
import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import { AppError } from "../utils/AppError.js";

// Bestämmer vilken information som ska hämtas om rum och användare.
const POPULATE_ROOM = { path: "roomId", select: "name type capacity" };
const POPULATE_USER = { path: "userId", select: "username" };

// Gör om datum till svensk tidsvisning.
function formatTime(date) {
  return date.toLocaleString("sv-SE", {
    timeZone: "Europe/Stockholm",
    dateStyle: "short",
    timeStyle: "short",
  });
}

// Skapar en läsbar beskrivning av bokningen.
function describeBooking(booking) {
  return `${booking.roomId.name}, ${formatTime(booking.startTime)}–${formatTime(booking.endTime)}`;
}

// Kontrollerar att start- och sluttiderna är giltiga.
function parseTimes(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError(
      400,
      "Ogiltigt datum. Använd formatet 2026-12-10T09:00:00Z.",
    );
  }

  if (end <= start) {
    throw new AppError(400, "Sluttiden måste vara efter starttiden.");
  }

  if (start < new Date()) {
    throw new AppError(
      400,
      "Det går inte att boka en tid som redan har passerat.",
    );
  }

  return { start, end };
}

// Kontrollerar om en annan bokning överlappar den valda tiden.
async function assertRoomIsFree(roomId, start, end, ignoreBookingId = null) {
  const conflict = await Booking.exists({
    roomId,
    _id: { $ne: ignoreBookingId },
    startTime: { $lt: end },
    endTime: { $gt: start },
  });

  if (conflict) {
    throw new AppError(
      409,
      "Rummet är redan bokat under den tiden. Välj en annan tid eller ett annat rum.",
    );
  }
}

// Kontrollerar att rummet finns i databasen.
async function findRoom(roomId) {
  const room = await Room.findById(roomId);

  if (!room) throw new AppError(404, "Rummet finns inte.");

  return room;
}

// Kontrollerar att användaren äger bokningen eller är administratör.
async function findOwnBooking(req) {
  const booking = await Booking.findById(req.params.id);

  if (!booking) throw new AppError(404, "Bokningen finns inte.");

  const isOwner = booking.userId.toString() === req.user.id;

  if (!isOwner && req.user.role !== "Admin") {
    throw new AppError(403, "Du kan bara ändra dina egna bokningar.");
  }

  return booking;
}

// POST /bookings – skapar en ny bokning.
export async function createBooking(req, res) {
  const { roomId, startTime, endTime } = req.body ?? {};

  // Kontrollerar att alla obligatoriska uppgifter finns.
  if (!roomId || !startTime || !endTime) {
    throw new AppError(400, "roomId, startTime och endTime krävs.");
  }

  // Kontrollerar att rummet finns och att tiderna är giltiga.
  await findRoom(roomId);
  const { start, end } = parseTimes(startTime, endTime);

  // Kontrollerar att rummet är ledigt under den valda tiden.
  await assertRoomIsFree(roomId, start, end);

  // Sparar bokningen med den inloggade användarens ID.
  const booking = await Booking.create({
    roomId,
    userId: req.user.id,
    startTime: start,
    endTime: end,
  });

  // Hämtar även information om rummet och användaren.
  await booking.populate([POPULATE_ROOM, POPULATE_USER]);

  // Skickar en realtidsnotis och loggar bokningen.
  const message = `Ny bokning: ${describeBooking(booking)}`;
  notifyBookingChange("booking:created", booking, message);
  logger.info(`${req.user.username} bokade ${describeBooking(booking)}`);

  res.status(201).json({ message: "Bokningen har skapats.", booking });
}

// GET /bookings – användare ser sina egna, admin ser alla.
export async function getBookings(req, res) {
  const filter = req.user.role === "Admin" ? {} : { userId: req.user.id };

  const bookings = await Booking.find(filter)
    .sort({ startTime: 1 })
    .populate([POPULATE_ROOM, POPULATE_USER]);

  res.json(bookings);
}

// PUT /bookings/:id – uppdaterar en befintlig bokning.
export async function updateBooking(req, res) {
  // Kontrollerar att användaren får ändra bokningen.
  const booking = await findOwnBooking(req);
  const { roomId, startTime, endTime } = req.body ?? {};

  // Kräver att minst ett fält ska ändras.
  if (!roomId && !startTime && !endTime) {
    throw new AppError(
      400,
      "Skicka med minst ett fält att ändra: roomId, startTime eller endTime.",
    );
  }

  // Behåller gamla värden för fält som inte skickats med.
  const newRoomId = roomId ?? booking.roomId;

  if (roomId) await findRoom(roomId);

  const { start, end } = parseTimes(
    startTime ?? booking.startTime,
    endTime ?? booking.endTime,
  );

  // Kontrollerar att den nya tiden inte krockar med en annan bokning.
  // Den egna bokningen undantas från kontrollen.
  await assertRoomIsFree(newRoomId, start, end, booking._id);

  // Sparar de nya uppgifterna.
  booking.roomId = newRoomId;
  booking.startTime = start;
  booking.endTime = end;

  await booking.save();
  await booking.populate([POPULATE_ROOM, POPULATE_USER]);

  // Skickar notis och loggar ändringen.
  const message = `Bokningen ändrades av ${req.user.username}: ${describeBooking(booking)}`;
  notifyBookingChange("booking:updated", booking, message);
  logger.info(`${req.user.username} ändrade bokning ${booking._id}`);

  res.json({ message: "Bokningen har uppdaterats.", booking });
}

// DELETE /bookings/:id – tar bort en bokning.
export async function deleteBooking(req, res) {
  // Kontrollerar att användaren får ta bort bokningen.
  const booking = await findOwnBooking(req);

  await booking.populate([POPULATE_ROOM, POPULATE_USER]);
  await booking.deleteOne();

  // Skickar notis och loggar borttagningen.
  const message = `Bokningen togs bort av ${req.user.username}: ${describeBooking(booking)}`;
  notifyBookingChange("booking:deleted", booking, message);
  logger.info(`${req.user.username} tog bort bokning ${booking._id}`);

  res.json({ message: "Bokningen har tagits bort." });
}
