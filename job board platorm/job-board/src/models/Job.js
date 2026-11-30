const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  employer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Employer',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Description is required']
  },
  skills: [String],
  location: String,
  jobType: {
    type: String,
    enum: ['full-time', 'part-time', 'internship', 'contract'],
    default: 'full-time'
  },
  salaryMin: Number,
  salaryMax: Number,
  experienceRequired: Number,
  status: {
    type: String,
    enum: ['open', 'closed'],
    default: 'open'
  },
  deadline: Date
}, {
  timestamps: true
});

// Text index for search
jobSchema.index({ title: 'text', description: 'text', skills: 'text' });

module.exports = mongoose.model('Job', jobSchema);
