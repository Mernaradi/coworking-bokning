import mongoose from 'mongoose'

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    type: { type: String, enum: ['workspace', 'conference'], required: true },
  },
  { timestamps: true, versionKey: false },
)

export default mongoose.model('Room', roomSchema)
