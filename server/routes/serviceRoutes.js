const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const {
  createService, getServices, getService, updateService, deleteService,
} = require('../controllers/serviceController');

router.use(protect); // every route below needs a logged-in user

router.route('/').get(getServices).post(createService);
router.route('/:id').get(getService).put(updateService).delete(deleteService);

module.exports = router;