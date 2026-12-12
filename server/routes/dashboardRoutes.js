const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const { getSummary } = require('../controllers/statsController');

router.use(protect);
router.get('/summary', getSummary);

module.exports = router;