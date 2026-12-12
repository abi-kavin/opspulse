const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const {
  createService, getServices, getService, updateService, deleteService,
} = require('../controllers/serviceController');
const { checkNow, getChecks } = require('../controllers/checkController');

router.use(protect); // every route below needs a logged-in user

router.route('/').get(getServices).post(createService);
router.route('/:id').get(getService).put(updateService).delete(deleteService);
router.post('/:id/check', checkNow);
router.get('/:id/checks', getChecks);

module.exports = router;