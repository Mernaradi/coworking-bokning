import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
)

// Snabbar upp kontrollen om ett rum redan är bokat
bookingSchema.index({ roomId: 1, startTime: 1, endTime: 1 })

export default mongoose.model('Booking', bookingSchema)
