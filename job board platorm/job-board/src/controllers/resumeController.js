const Resume = require('../models/Resume');
const Candidate = require('../models/Candidate');
const fs = require('fs');

// @desc    Upload a resume
// @route   POST /api/resumes
// @access  Private (Candidate)
exports.uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a file' });
    }

    const candidate = await Candidate.findOne({ user: req.user.id });
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found' });
    }

    const isDefault = req.body.isDefault === 'true' || req.body.isDefault === true;

    // If setting as default, unset previous default resumes
    if (isDefault) {
      await Resume.updateMany(
        { candidate: candidate._id },
        { isDefault: false }
      );
    }

    // Check if it's the candidate's first resume, automatically make it default
    const count = await Resume.countDocuments({ candidate: candidate._id });

    const resume = await Resume.create({
      candidate: candidate._id,
      fileName: req.file.originalname,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      size: req.file.size,
      isDefault: count === 0 ? true : isDefault
    });

    res.status(201).json({ success: true, data: resume });
  } catch (err) {
    next(err);
  }
};

// @desc    Get candidate's resumes
// @route   GET /api/resumes
// @access  Private (Candidate)
exports.getResumes = async (req, res, next) => {
  try {
    const candidate = await Candidate.findOne({ user: req.user.id });
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found' });
    }

    const resumes = await Resume.find({ candidate: candidate._id }).sort('-uploadedAt');

    res.status(200).json({ success: true, count: resumes.length, data: resumes });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete resume
// @route   DELETE /api/resumes/:id
// @access  Private (Candidate)
exports.deleteResume = async (req, res, next) => {
  try {
    const candidate = await Candidate.findOne({ user: req.user.id });
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found' });
    }

    const resume = await Resume.findById(req.params.id);

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    // Make sure user owns the resume
    if (resume.candidate.toString() !== candidate._id.toString()) {
      return res.status(401).json({ success: false, message: 'Not authorized to delete this resume' });
    }

    // Delete file from filesystem
    if (fs.existsSync(resume.filePath)) {
      fs.unlinkSync(resume.filePath);
    }

    await resume.deleteOne();

    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    next(err);
  }
};
