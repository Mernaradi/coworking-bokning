import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDatabaseConnected } from "./config/database.js";
import { isCacheConnected } from "./config/redis.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import authRoutes from "./routes/authRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import userRoutes from "./routes/userRoutes.js";

// Hämtar sökvägen till den här filens mapp.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Skapar Express-appen.
const app = express();

// Gör att servern kan läsa rätt IP-adress bakom Renders proxy.
app.set("trust proxy", 1);

// Lägger till säkerhetsinställningar.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: ["'self'", "ws:", "wss:"],
        upgradeInsecureRequests: null,
      },
    },
  }),
);

// Tillåter anrop från andra webbplatser.
app.use(cors());

// Loggar inkommande förfrågningar.
app.use(requestLogger);

// Gör att servern kan läsa JSON-data från anrop.
app.use(express.json({ limit: "10kb" }));

// Gör testpanelen i public-mappen tillgänglig.
app.use(express.static(path.join(__dirname, "..", "public")));

// Kontrollerar om servern och dess anslutningar fungerar.
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    database: isDatabaseConnected() ? "ansluten" : "inte ansluten",
    cache: isCacheConnected() ? "ansluten" : "avstängd",
  });
});

// Kopplar olika adresser till rätt routes.
app.use("/", authRoutes);
app.use("/rooms", roomRoutes);
app.use("/bookings", bookingRoutes);
app.use("/users", userRoutes);

// Hanterar adresser som inte finns.
app.use(notFound);

// Samlar upp och hanterar fel i API:et.
app.use(errorHandler);

// Gör Express-appen tillgänglig för server.js.
export default app;
