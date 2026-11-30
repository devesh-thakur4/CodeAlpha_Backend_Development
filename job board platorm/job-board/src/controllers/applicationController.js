const Application = require('../models/Application');
const Job = require('../models/Job');
const Candidate = require('../models/Candidate');
const Employer = require('../models/Employer');
const Resume = require('../models/Resume');
const sendEmail = require('../services/notificationService');

// @desc    Apply to a job
// @route   POST /api/jobs/:id/apply
// @access  Private (Candidate)
exports.applyToJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id).populate({
      path: 'employer',
      populate: { path: 'user', select: 'email' }
    });

    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    if (job.status === 'closed') {
      return res.status(400).json({ success: false, message: 'Job is closed for applications' });
    }

    if (job.deadline && new Date(job.deadline) < new Date()) {
      return res.status(400).json({ success: false, message: 'Job deadline has passed' });
    }

    const candidate = await Candidate.findOne({ user: req.user.id });
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found' });
    }

    // Check for duplicate application
    const existingApplication = await Application.findOne({
      job: job._id,
      candidate: candidate._id
    });

    if (existingApplication) {
      return res.status(400).json({ success: false, message: 'You have already applied for this job' });
    }

    // Get resume
    let resumeId = req.body.resume;
    if (!resumeId) {
      const defaultResume = await Resume.findOne({ candidate: candidate._id, isDefault: true });
      if (!defaultResume) {
        return res.status(400).json({ success: false, message: 'Please provide a resume or set a default resume' });
      }
      resumeId = defaultResume._id;
    }

    const application = await Application.create({
      job: job._id,
      candidate: candidate._id,
      resume: resumeId,
      coverLetter: req.body.coverLetter,
      statusHistory: [{ status: 'applied' }]
    });

    // Notify Employer
    try {
      await sendEmail({
        email: job.employer.user.email,
        subject: `New Application for ${job.title}`,
        message: `Hello,\n\nYou have received a new application for the position: ${job.title}.\n\nCandidate: ${req.user.name}\n\nLog in to your dashboard to review the application.`
      });
    } catch (err) {
      console.error('Email could not be sent');
    }

    res.status(201).json({ success: true, data: application });
  } catch (err) {
    next(err);
  }
};

// @desc    Get candidate's applications
// @route   GET /api/applications/me
// @access  Private (Candidate)
exports.getMyApplications = async (req, res, next) => {
  try {
    const candidate = await Candidate.findOne({ user: req.user.id });
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found' });
    }

    const applications = await Application.find({ candidate: candidate._id })
      .populate({
        path: 'job',
        select: 'title companyName location salaryMin salaryMax',
        populate: { path: 'employer', select: 'companyName' }
      })
      .sort('-createdAt');

    res.status(200).json({ success: true, count: applications.length, data: applications });
  } catch (err) {
    next(err);
  }
};

// @desc    Get applications for a job (Employer only)
// @route   GET /api/jobs/:id/applications
// @access  Private (Employer)
exports.getJobApplications = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    const employer = await Employer.findOne({ user: req.user.id });

    // Ensure user owns the job
    if (job.employer.toString() !== employer._id.toString() && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, message: 'Not authorized to view these applications' });
    }

    const applications = await Application.find({ job: job._id })
      .populate({
        path: 'candidate',
        populate: { path: 'user', select: 'name email' }
      })
      .populate('resume')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: applications.length, data: applications });
  } catch (err) {
    next(err);
  }
};

// @desc    Update application status
// @route   PATCH /api/applications/:id/status
// @access  Private (Employer)
exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: 'Please provide a status' });
    }

    const application = await Application.findById(req.params.id)
      .populate({
        path: 'job',
        select: 'title employer'
      })
      .populate({
        path: 'candidate',
        populate: { path: 'user', select: 'name email' }
      });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const employer = await Employer.findOne({ user: req.user.id });

    // Check if employer owns the job the application is for
    if (application.job.employer.toString() !== employer._id.toString() && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, message: 'Not authorized to update this application' });
    }

    application.status = status;
    application.statusHistory.push({ status, changedAt: Date.now() });

    await application.save();

    // Notify Candidate
    try {
      await sendEmail({
        email: application.candidate.user.email,
        subject: `Application Status Update: ${application.job.title}`,
        message: `Hello ${application.candidate.user.name},\n\nThe status of your application for "${application.job.title}" has been updated to: ${status.replace('_', ' ').toUpperCase()}.\n\nLog in to your dashboard for more details.`
      });
    } catch (err) {
      console.error('Email could not be sent');
    }

    res.status(200).json({ success: true, data: application });
  } catch (err) {
    next(err);
  }
};
