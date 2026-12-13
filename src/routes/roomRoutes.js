import { Router } from "express";
import {
  createRoom,
  deleteRoom,
  getRooms,
  updateRoom,
} from "../controllers/roomController.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

// Skapar en router för rummens API-adresser.
const router = Router();

// Kräver att användaren är inloggad för alla adresser i denna router.
router.use(authenticate);

// Alla inloggade användare får se rummen.
router.get("/", getRooms);

// Endast administratörer får skapa rum.
router.post("/", requireAdmin, createRoom);

// Endast administratörer får uppdatera rum.
router.put("/:id", requireAdmin, updateRoom);

// Endast administratörer får ta bort rum.
router.delete("/:id", requireAdmin, deleteRoom);

// Gör routern tillgänglig för app.js.
export default router;
