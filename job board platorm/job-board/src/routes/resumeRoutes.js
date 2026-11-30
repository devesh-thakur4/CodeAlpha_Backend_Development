const express = require('express');
const {
  uploadResume,
  getResumes,
  deleteResume
} = require('../controllers/resumeController');

const { protect, authorize } = require('../middleware/auth');
const upload = require('../config/multer');

const router = express.Router();

router.use(protect);
router.use(authorize('candidate'));

router.post('/', upload.single('resume'), uploadResume);
router.get('/', getResumes);
router.delete('/:id', deleteResume);

module.exports = router;
