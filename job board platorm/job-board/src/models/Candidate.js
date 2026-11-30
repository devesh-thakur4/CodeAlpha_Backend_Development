const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  phone: String,
  location: String,
  skills: [String],
  experienceYears: Number,
  education: String,
  headline: String
}, {
  timestamps: true
});

module.exports = mongoose.model('Candidate', candidateSchema);
