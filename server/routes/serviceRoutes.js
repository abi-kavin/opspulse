const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const {
  createService, getServices, getService, updateService, deleteService,
} = require('../controllers/serviceController');
const { checkNow, getChecks } = require('../controllers/checkController');
const { getServiceStats } = require('../controllers/statsController');

router.use(protect); // every route below needs a logged-in user

router.route('/').get(getServices).post(createService);
router.route('/:id').get(getService).put(updateService).delete(deleteService);
router.post('/:id/check', checkNow);
router.get('/:id/checks', getChecks);
router.get('/:id/stats', getServiceStats);

module.exports = router;