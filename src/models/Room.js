import mongoose from "mongoose";

// Skapar en mall för hur rum ska se ut i databasen.
const roomSchema = new mongoose.Schema(
  {
    // Rummets namn är obligatoriskt.
    name: { type: String, required: true, trim: true },

    // Anger hur många personer rummet har plats för.
    // Kapaciteten måste vara minst 1.
    capacity: { type: Number, required: true, min: 1 },

    // Anger rumstyp. Endast workspace eller conference är tillåtet.
    type: { type: String, enum: ["workspace", "conference"], required: true },
  },
  // Sparar automatiskt skapandedatum och senaste ändringsdatum.
  // Stänger av Mongoose interna versionsfält.
  { timestamps: true, versionKey: false },
);

// Skapar och exporterar Room-modellen.
export default mongoose.model("Room", roomSchema);
