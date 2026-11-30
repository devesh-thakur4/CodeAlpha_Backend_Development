# Job Board Platform Backend

A robust, production-style Node.js backend for a job board platform, featuring role-based authentication, file management, application tracking, and admin analytics.

## Tech Stack
- **Runtime**: Node.js + Express.js
- **Database**: MongoDB + Mongoose
- **Auth**: JWT, bcrypt
- **Validation**: Joi (logic implemented in controllers)
- **Uploads**: Multer (PDF, DOC, DOCX)
- **Email**: Nodemailer (SMTP)
- **Security**: Helmet, CORS, Rate Limiting

## Setup
1. Clone the repository.
2. Install dependencies: `npm install`
3. Configure `.env`: Copy `.env.example` to `.env` and update your MongoDB URI and SMTP settings.
4. Seed the database: `npm run seed`
5. Start development: `npm run dev`

## API Endpoints

| Endpoint | Method | Role | Description |
| :--- | :--- | :--- | :--- |
| `/api/auth/register` | POST | Public | Register new user/profile |
| `/api/auth/login` | POST | Public | Login user |
| `/api/jobs` | GET | Public | List all jobs (filters/pagination) |
| `/api/jobs` | POST | Employer | Post a new job |
| `/api/jobs/:id/apply` | POST | Candidate | Apply for a job |
| `/api/resumes` | POST | Candidate | Upload a resume |
| `/api/admin/reports` | GET | Admin | View platform analytics |

## Testing (cURL Examples)

**1. Login (Get Token)**
```bash
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d '{"email": "alex@candidate.com", "password": "password123"}'
```

**2. List Jobs (Public)**
```bash
curl -X GET "http://localhost:5000/api/jobs?keyword=Node.js&page=1"
```

**3. Apply for Job (Candidate)**
```bash
curl -X POST http://localhost:5000/api/jobs/<JOB_ID>/apply \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"coverLetter": "Extremely interested."}'
```
