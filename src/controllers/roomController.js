import logger from "../config/logger.js";
import { deleteCache, getCache, setCache } from "../config/redis.js";
import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import { AppError } from "../utils/AppError.js";

// Nyckel som används för att hitta rummens lista i Redis.
const ROOMS_CACHE_KEY = "rooms:all";

// Tillåtna rumstyper.
const ROOM_TYPES = ["workspace", "conference"];

// Kontrollerar att rummets information är korrekt.
// Vid uppdatering behöver inte alla fält skickas med.
function validateRoom(body, { partial = false } = {}) {
  const { name, capacity, type } = body ?? {};
  const room = {};

  // Kontrollerar rummets namn.
  if (name !== undefined || !partial) {
    if (typeof name !== "string" || !name.trim() || name.length > 100) {
      throw new AppError(400, "Namn krävs (högst 100 tecken).");
    }
    room.name = name.trim();
  }

  // Kontrollerar rummets kapacitet.
  if (capacity !== undefined || !partial) {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000) {
      throw new AppError(
        400,
        "Kapacitet måste vara ett heltal mellan 1 och 1000.",
      );
    }
    room.capacity = capacity;
  }

  // Kontrollerar att rumstypen är tillåten.
  if (type !== undefined || !partial) {
    if (!ROOM_TYPES.includes(type)) {
      throw new AppError(400, 'Typ måste vara "workspace" eller "conference".');
    }
    room.type = type;
  }

  // Vid uppdatering måste minst ett fält anges.
  if (partial && Object.keys(room).length === 0) {
    throw new AppError(
      400,
      "Skicka med minst ett fält att uppdatera: name, capacity eller type.",
    );
  }

  return room;
}

// GET /rooms – hämtar rum från Redis eller MongoDB.
export async function getRooms(req, res) {
  // Försöker först hitta rummens lista i cachen.
  const cachedRooms = await getCache(ROOMS_CACHE_KEY);

  if (cachedRooms) {
    res.set("X-Cache", "HIT");
    return res.json(cachedRooms);
  }

  // Om listan inte finns i cachen hämtas den från databasen.
  const rooms = await Room.find().sort({ name: 1 }).lean();

  // Sparar listan i Redis i 60 sekunder.
  await setCache(ROOMS_CACHE_KEY, rooms, 60);

  res.set("X-Cache", "MISS");
  res.json(rooms);
}

// POST /rooms – skapar ett nytt rum (endast admin).
export async function createRoom(req, res) {
  const room = await Room.create(validateRoom(req.body));

  // Rensar cachen så att den nya informationen kan hämtas.
  await deleteCache(ROOMS_CACHE_KEY);

  logger.info(`${req.user.username} skapade rummet "${room.name}"`);
  res.status(201).json({ message: "Rummet har skapats.", room });
}

// PUT /rooms/:id – uppdaterar ett befintligt rum (endast admin).
export async function updateRoom(req, res) {
  const room = await Room.findByIdAndUpdate(
    req.params.id,
    validateRoom(req.body, { partial: true }),
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!room) throw new AppError(404, "Rummet finns inte.");

  // Rensar cachen efter uppdateringen.
  await deleteCache(ROOMS_CACHE_KEY);

  logger.info(`${req.user.username} uppdaterade rummet "${room.name}"`);
  res.json({ message: "Rummet har uppdaterats.", room });
}

// DELETE /rooms/:id – tar bort ett rum och dess bokningar (endast admin).
export async function deleteRoom(req, res) {
  const room = await Room.findByIdAndDelete(req.params.id);
  if (!room) throw new AppError(404, "Rummet finns inte.");

  // Tar även bort alla bokningar som tillhör rummet.
  const { deletedCount } = await Booking.deleteMany({ roomId: room._id });

  // Rensar cachen efter borttagningen.
  await deleteCache(ROOMS_CACHE_KEY);

  logger.info(
    `${req.user.username} tog bort rummet "${room.name}" och ${deletedCount} bokningar`,
  );
  res.json({
    message: "Rummet har tagits bort.",
    deletedBookings: deletedCount,
  });
}
