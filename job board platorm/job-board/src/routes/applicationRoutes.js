const express = require('express');
const {
  getMyApplications,
  updateApplicationStatus
} = require('../controllers/applicationController');

const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/me', authorize('candidate'), getMyApplications);
router.patch('/:id/status', authorize('employer', 'admin'), updateApplicationStatus);

module.exports = router;
