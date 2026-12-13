import { Router } from "express";
import {
  createBooking,
  deleteBooking,
  getBookings,
  updateBooking,
} from "../controllers/bookingController.js";
import { authenticate } from "../middleware/auth.js";

// Skapar en router för bokningarnas API-adresser.
const router = Router();

// Kräver att användaren är inloggad för alla bokningsfunktioner.
router.use(authenticate);

// Skapar en ny bokning.
router.post("/", createBooking);

// Hämtar bokningar.
router.get("/", getBookings);

// Uppdaterar en befintlig bokning.
router.put("/:id", updateBooking);

// Tar bort en befintlig bokning.
router.delete("/:id", deleteBooking);

// Gör routern tillgänglig för app.js.
export default router;
