const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const { getIncidents } = require('../controllers/incidentController');

router.use(protect);
router.get('/', getIncidents);

module.exports = router;