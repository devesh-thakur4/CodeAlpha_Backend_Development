const mongoose = require('mongoose');

const employerSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  companyName: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true
  },
  website: String,
  industry: String,
  location: String,
  description: String,
  logo: String
}, {
  timestamps: true
});

module.exports = mongoose.model('Employer', employerSchema);
