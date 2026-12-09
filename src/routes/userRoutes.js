import { Router } from 'express'
import { deleteUser, getUsers } from '../controllers/userController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()

router.use(authenticate, requireAdmin)

router.get('/', getUsers)
router.delete('/:id', deleteUser)

export default router
