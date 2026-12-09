import { Router } from 'express'
import { createRoom, deleteRoom, getRooms, updateRoom } from '../controllers/roomController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

// Alla inloggade kan se rummen (de behövs för att kunna boka). Bara admin kan ändra dem.
router.get('/', getRooms)
router.post('/', requireAdmin, createRoom)
router.put('/:id', requireAdmin, updateRoom)
router.delete('/:id', requireAdmin, deleteRoom)

export default router
