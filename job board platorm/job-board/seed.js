const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./src/models/User');
const Employer = require('./src/models/Employer');
const Candidate = require('./src/models/Candidate');
const Job = require('./src/models/Job');
const Resume = require('./src/models/Resume');
const Application = require('./src/models/Application');

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected for seeding...');

    // Clear DB
    await User.deleteMany();
    await Employer.deleteMany();
    await Candidate.deleteMany();
    await Job.deleteMany();
    await Resume.deleteMany();
    await Application.deleteMany();

    console.log('Cleared old data...');

    // 1. Create Admin
    const adminUser = await User.create({
      name: 'System Admin',
      email: 'admin@jobboard.com',
      password: 'password123',
      role: 'admin'
    });

    // 2. Create Employer User & Profile
    const employerUser = await User.create({
      name: 'TechCorp HR',
      email: 'hr@techcorp.com',
      password: 'password123',
      role: 'employer'
    });

    const employer = await Employer.create({
      user: employerUser._id,
      companyName: 'TechCorp Inc.',
      website: 'https://techcorp.com',
      industry: 'Software & Technology',
      location: 'San Francisco, CA',
      description: 'Leading innovations in web cloud architectures.'
    });

    // 3. Create Candidate User & Profile
    const candidateUser = await User.create({
      name: 'Alex Johnson',
      email: 'alex@candidate.com',
      password: 'password123',
      role: 'candidate'
    });

    const candidate = await Candidate.create({
      user: candidateUser._id,
      phone: '+1234567890',
      location: 'New York, NY',
      skills: ['Node.js', 'Express', 'MongoDB', 'React'],
      experienceYears: 4,
      education: 'B.S. in Computer Science',
      headline: 'Full-Stack Developer passionate about scalability'
    });

    // 4. Create Resume for Candidate
    const resume = await Resume.create({
      candidate: candidate._id,
      fileName: 'alex_johnson_resume.pdf',
      filePath: 'uploads/resumes/sample_resume.pdf',
      mimeType: 'application/pdf',
      size: 102400,
      isDefault: true
    });

    // 5. Create Jobs
    const job1 = await Job.create({
      employer: employer._id,
      title: 'Senior Node.js Backend Engineer',
      description: 'We are seeking a Backend Engineer with strong expertise in Express and MongoDB.',
      skills: ['Node.js', 'MongoDB', 'Express', 'JWT'],
      location: 'Remote',
      jobType: 'full-time',
      salaryMin: 90000,
      salaryMax: 130000,
      experienceRequired: 4,
      status: 'open'
    });

    const job2 = await Job.create({
      employer: employer._id,
      title: 'Frontend React Specialist',
      description: 'Looking for a React developer to build interactive visual components.',
      skills: ['React', 'CSS', 'JavaScript'],
      location: 'San Francisco, CA',
      jobType: 'full-time',
      salaryMin: 80000,
      salaryMax: 110000,
      experienceRequired: 2,
      status: 'open'
    });

    // 6. Create Application
    await Application.create({
      job: job1._id,
      candidate: candidate._id,
      resume: resume._id,
      coverLetter: 'I have 4 years of Node.js experience and would love to join your engineering team.',
      status: 'applied',
      statusHistory: [{ status: 'applied', changedAt: new Date() }]
    });

    console.log('Seeding completed successfully!');
    process.exit();
  } catch (error) {
    console.error(`Error during seeding: ${error.message}`);
    process.exit(1);
  }
};

seedData();
