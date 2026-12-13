const router = require('express').Router();
const { getStatus } = require('../controllers/publicController');

router.get('/status', getStatus);

module.exports = router;