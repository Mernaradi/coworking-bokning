import mongoose from "mongoose";

// Skapar en mall för hur användare ska sparas i databasen.
const userSchema = new mongoose.Schema(
  {
    // Användarnamnet måste anges och vara unikt.
    username: { type: String, required: true, unique: true, trim: true },

    // Lösenordet måste anges men hämtas inte automatiskt från databasen.
    password: { type: String, required: true, select: false },

    // Användaren kan vara vanlig användare eller administratör.
    role: { type: String, enum: ["User", "Admin"], default: "User" },
  },
  // Sparar automatiskt när kontot skapades och uppdaterades.
  { timestamps: true },
);

// Tar bort lösenord och intern versionsinformation från API-svar.
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

// Skapar och exporterar User-modellen.
export default mongoose.model("User", userSchema);
