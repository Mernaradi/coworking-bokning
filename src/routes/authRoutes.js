import { Router } from "express";
import { login, register } from "../controllers/authController.js";

// Skapar en router för autentiseringsadresserna.
const router = Router();

// Kopplar registreringsadressen till register-funktionen.
router.post("/register", register);

// Kopplar inloggningsadressen till login-funktionen.
router.post("/login", login);

// Gör routern tillgänglig för app.js.
export default router;
