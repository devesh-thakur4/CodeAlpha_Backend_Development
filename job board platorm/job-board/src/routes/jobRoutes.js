const express = require('express');
const {
  createJob,
  getJobs,
  getJob,
  updateJob,
  deleteJob,
  getEmployerJobs
} = require('../controllers/jobController');

const {
  applyToJob,
  getJobApplications
} = require('../controllers/applicationController');

const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', getJobs);
router.get('/employer/me', protect, authorize('employer'), getEmployerJobs);
router.get('/:id', getJob);

router.post('/', protect, authorize('employer', 'admin'), createJob);
router.put('/:id', protect, authorize('employer', 'admin'), updateJob);
router.delete('/:id', protect, authorize('employer', 'admin'), deleteJob);

// Application nested routes
router.post('/:id/apply', protect, authorize('candidate'), applyToJob);
router.get('/:id/applications', protect, authorize('employer', 'admin'), getJobApplications);

module.exports = router;
