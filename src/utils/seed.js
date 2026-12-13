import bcrypt from "bcrypt";
import { config } from "../config/env.js";
import logger from "../config/logger.js";
import Room from "../models/Room.js";
import User from "../models/User.js";

// Exempelrum som kan läggas in automatiskt i databasen.
const defaultRooms = [
  { name: "Konferensrum Ekeby", capacity: 12, type: "conference" },
  { name: "Konferensrum Lindö", capacity: 6, type: "conference" },
  { name: "Fokusrum", capacity: 2, type: "workspace" },
  { name: "Arbetsplats 1", capacity: 1, type: "workspace" },
  { name: "Arbetsplats 2", capacity: 1, type: "workspace" },
];

// Skapar ett administratörskonto och exempelrum om de saknas.
export async function seedDatabase() {
  // Hämtar administratörens uppgifter från projektets inställningar.
  const { adminUsername, adminPassword } = config;

  // Kontrollerar att administratörens uppgifter finns.
  if (adminUsername && adminPassword) {
    // Kontrollerar om administratörskontot redan finns.
    const adminExists = await User.exists({ username: adminUsername });

    // Skapar kontot om det inte redan finns.
    if (!adminExists) {
      // Hashar lösenordet innan det sparas.
      const password = await bcrypt.hash(adminPassword, 10);

      await User.create({ username: adminUsername, password, role: "Admin" });
      logger.info(`Admin-kontot "${adminUsername}" skapades`);
    }
  }

  // Kontrollerar om databasen saknar rum.
  if ((await Room.countDocuments()) === 0) {
    // Lägger in alla fem exempelrum.
    await Room.insertMany(defaultRooms);
    logger.info(`${defaultRooms.length} rum skapades`);
  }
}
