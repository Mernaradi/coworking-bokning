import mongoose from "mongoose";

// Skapar en mall för hur bokningar ska sparas i databasen.
const bookingSchema = new mongoose.Schema(
  {
    // ID för rummet som bokas.
    // ref kopplar bokningen till Room-modellen.
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },

    // ID för användaren som gör bokningen.
    // ref kopplar bokningen till User-modellen.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Datum och tid då bokningen börjar.
    startTime: { type: Date, required: true },

    // Datum och tid då bokningen slutar.
    endTime: { type: Date, required: true },
  },
  // Sparar automatiskt skapandedatum och senaste ändringsdatum.
  // Stänger av Mongoose interna versionsfält.
  { timestamps: true, versionKey: false },
);

// Skapar ett index för att snabbare hitta bokningar för ett visst rum och tidsintervall.
bookingSchema.index({ roomId: 1, startTime: 1, endTime: 1 });

// Skapar och exporterar Booking-modellen.
export default mongoose.model("Booking", bookingSchema);
