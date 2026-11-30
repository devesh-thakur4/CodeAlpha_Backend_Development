const express = require('express');
const {
  getUsers,
  toggleUserStatus,
  getAllApplications,
  getReports
} = require('../controllers/adminController');

const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.use(authorize('admin'));

router.get('/users', getUsers);
router.patch('/users/:id/status', toggleUserStatus);
router.get('/applications', getAllApplications);
router.get('/reports', getReports);

module.exports = router;
