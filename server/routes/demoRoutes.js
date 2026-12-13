const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const { health, setup, state, breakDemo, fixDemo } = require('../controllers/demoController');

router.get('/health', health); // public: this is what gets monitored

router.use(protect);
router.post('/setup', setup);
router.get('/state', state);
router.post('/break', breakDemo);
router.post('/fix', fixDemo);

module.exports = router;