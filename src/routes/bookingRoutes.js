import { Router } from 'express'
import { createBooking, deleteBooking, getBookings, updateBooking } from '../controllers/bookingController.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.post('/', createBooking)
router.get('/', getBookings)
router.put('/:id', updateBooking)
router.delete('/:id', deleteBooking)

export default router
