import logger from "../config/logger.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";

// GET /users – hämtar alla användare med deras bokningar (endast admin).
export async function getUsers(req, res) {
  // Hämtar alla användare och sorterar dem efter användarnamn.
  const users = await User.find().sort({ username: 1 }).lean();

  // Hämtar alla bokningar och information om vilket rum de gäller.
  const bookings = await Booking.find()
    .sort({ startTime: 1 })
    .populate("roomId", "name")
    .lean();

  // Kopplar varje användares bokningar till rätt användare.
  const result = users.map(({ password, __v, ...user }) => ({
    ...user,
    bookings: bookings.filter(
      (booking) => booking.userId.toString() === user._id.toString(),
    ),
  }));

  // Skickar tillbaka användarna med deras bokningar.
  res.json(result);
}

// DELETE /users/:id – tar bort en användare och dess bokningar (endast admin).
export async function deleteUser(req, res) {
  // Förhindrar administratören från att ta bort sitt eget konto.
  if (req.params.id === req.user.id) {
    throw new AppError(400, "Du kan inte ta bort ditt eget konto.");
  }

  // Letar upp användaren och tar bort kontot.
  const user = await User.findByIdAndDelete(req.params.id);

  if (!user) throw new AppError(404, "Användaren finns inte.");

  // Tar även bort alla bokningar som tillhör användaren.
  const { deletedCount } = await Booking.deleteMany({ userId: user._id });

  // Loggar borttagningen.
  logger.info(
    `${req.user.username} tog bort användaren ${user.username} och ${deletedCount} bokningar`,
  );

  res.json({
    message: "Användaren har tagits bort.",
    deletedBookings: deletedCount,
  });
}
