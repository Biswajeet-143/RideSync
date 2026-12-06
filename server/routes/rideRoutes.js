const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const authenticateToken = require('../middleware/authMiddleware');

router.use(authenticateToken);

router.get('/', rideController.getMyRides);
router.post('/', rideController.createRide);
router.post('/join', rideController.joinRide);
router.get('/:rideId', rideController.getRideDetails);
router.patch('/:rideId/status', rideController.updateRideStatus);
router.patch('/:rideId/destination', rideController.updateDestination);
router.delete('/:rideId/leave', rideController.leaveRide);

module.exports = router;