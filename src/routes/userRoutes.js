import { Router } from "express";
import { deleteUser, getUsers } from "../controllers/userController.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

// Skapar en router för användaradministrationen.
const router = Router();

// Alla adresser kräver både inloggning och administratörsbehörighet.
router.use(authenticate, requireAdmin);

// Hämtar alla användare.
router.get("/", getUsers);

// Tar bort en användare baserat på användarens ID.
router.delete("/:id", deleteUser);

// Gör routern tillgänglig för app.js.
export default router;
