const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { startMonitoring } = require('../controllers/monitoringController');

router.post('/start/:roomId', (req, res, next) => {
  console.log(`[ROUTE] Monitoring start called for room: ${req.params.roomId}`);
  next();
}, auth, startMonitoring);

module.exports = router;