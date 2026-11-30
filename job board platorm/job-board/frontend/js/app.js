/* ========================================
   TalentPulse — Application Logic & API Layer
   Connects Candidate, Employer, Admin & Auth UI
   to Express + MongoDB with preview fallback.
   ======================================== */

const API_BASE = '/api';

const Auth = {
  getToken: () => localStorage.getItem('token'),
  setToken: (t) => localStorage.setItem('token', t),
  getUser: () => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { return null; }
  },
  setUser: (u) => localStorage.setItem('user', JSON.stringify(u)),
  clear: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};

const MOCK_DATA = {
  jobs: [
    {
      _id: 'job1',
      title: 'Senior Node.js Backend Engineer',
      employer: { companyName: 'TechCorp Inc.', location: 'San Francisco, CA' },
      description: 'Build production REST APIs with Express and MongoDB, text-indexed search, and JWT role authentication.',
      skills: ['Node.js', 'MongoDB', 'Express', 'JWT'],
      location: 'Remote',
      jobType: 'full-time',
      salaryMin: 90000,
      salaryMax: 130000,
      experienceRequired: 4,
      status: 'open'
    },
    {
      _id: 'job2',
      title: 'Frontend React Specialist',
      employer: { companyName: 'TechCorp Inc.', location: 'San Francisco, CA' },
      description: 'Craft accessible interfaces, workspace components, and responsive hiring dashboards for modern web teams.',
      skills: ['React', 'CSS', 'JavaScript'],
      location: 'San Francisco, CA',
      jobType: 'full-time',
      salaryMin: 80000,
      salaryMax: 110000,
      experienceRequired: 2,
      status: 'open'
    },
    {
      _id: 'job3',
      title: 'Platform API Engineer',
      employer: { companyName: 'Northstar Systems', location: 'New York, NY' },
      description: 'Design resilient webhook pipelines, resume storage workflows, and rate-limited public API endpoints.',
      skills: ['Node.js', 'TypeScript', 'MongoDB'],
      location: 'New York, NY',
      jobType: 'contract',
      salaryMin: 95000,
      salaryMax: 125000,
      experienceRequired: 3,
      status: 'open'
    }
  ],
  applications: [
    {
      _id: 'app1',
      job: { _id: 'job1', title: 'Senior Node.js Backend Engineer', employer: { companyName: 'TechCorp Inc.' }, location: 'Remote', salaryMin: 90000, salaryMax: 130000 },
      candidate: { user: { name: 'Alex Johnson', email: 'alex@candidate.com' }, headline: 'Full-Stack Developer passionate about scalability' },
      resume: { fileName: 'alex_johnson_resume.pdf', filePath: 'uploads/resumes/sample_resume.pdf' },
      status: 'shortlisted',
      coverLetter: 'I have 4 years of Node.js experience and would love to join your engineering team.',
      statusHistory: [
        { status: 'applied', changedAt: new Date(Date.now() - 86400000 * 3).toISOString() },
        { status: 'under_review', changedAt: new Date(Date.now() - 86400000 * 2).toISOString() },
        { status: 'shortlisted', changedAt: new Date(Date.now() - 86400000).toISOString() }
      ],
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
    }
  ],
  resumes: [
    {
      _id: 'res1',
      fileName: 'alex_johnson_resume.pdf',
      filePath: 'uploads/resumes/sample_resume.pdf',
      mimeType: 'application/pdf',
      size: 102400,
      isDefault: true,
      uploadedAt: new Date(Date.now() - 86400000 * 5).toISOString()
    }
  ],
  users: [
    { _id: 'u1', name: 'System Admin', email: 'admin@jobboard.com', role: 'admin', isActive: true },
    { _id: 'u2', name: 'TechCorp HR', email: 'hr@techcorp.com', role: 'employer', isActive: true },
    { _id: 'u3', name: 'Alex Johnson', email: 'alex@candidate.com', role: 'candidate', isActive: true }
  ],
  reports: {
    totalUsers: 3,
    totalEmployers: 1,
    totalCandidates: 1,
    totalJobs: 3,
    openJobs: 3,
    totalApplications: 1,
    statusBreakdown: [
      { _id: 'shortlisted', count: 1 }
    ],
    topLocations: [
      { _id: 'Remote', count: 1 },
      { _id: 'San Francisco, CA', count: 1 },
      { _id: 'New York, NY', count: 1 }
    ]
  }
};

let apiLive = true;

async function apiFetch(endpoint, options = {}) {
  const token = Auth.getToken();
  const headers = { ...options.headers };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { success: false, message: text || 'Unexpected response' }; }
    apiLive = res.status < 500;
    updateApiPill();
    return { ...data, httpStatus: res.status };
  } catch (err) {
    apiLive = false;
    updateApiPill();
    return { success: false, offline: true, message: 'Backend offline — preview mode active' };
  }
}

function updateApiPill() {
  const pill = document.getElementById('api-status-pill');
  if (!pill) return;
  const user = Auth.getUser();
  const label = apiLive
    ? (user ? `Connected · ${user.name} (${user.role})` : 'API connected · Sign in to save')
    : 'Preview mode · Sample data active';
  pill.innerHTML = `<span class="ws-pill__dot ${apiLive ? '' : 'is-offline'}"></span><span>${escapeHtml(label)}</span>`;
}

function showToast(id, msg, type = 'ok') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `ws-toast ${type === 'err' ? 'is-err' : 'is-ok'}`;
  el.hidden = false;
}

function hideToast(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

document.addEventListener('DOMContentLoaded', () => {
  updateApiPill();
  setupSignOut();

  const path = window.location.pathname;
  if (path.includes('login')) {
    initAuthPage();
  } else if (path.includes('candidate-dashboard')) {
    initCandidateDashboard();
  } else if (path.includes('employer-dashboard')) {
    initEmployerDashboard();
  } else if (path.includes('admin-dashboard')) {
    initAdminDashboard();
  }
});

function setupSignOut() {
  document.getElementById('btn-sign-out')?.addEventListener('click', (e) => {
    e.preventDefault();
    Auth.clear();
    window.location.href = 'login.html';
  });
}

/* ========================================
   Auth Page (Sign in & Register)
   ======================================== */
function initAuthPage() {
  const tabLogin = document.getElementById('tab-btn-login');
  const tabReg = document.getElementById('tab-btn-register');
  const paneLogin = document.getElementById('pane-login');
  const paneReg = document.getElementById('pane-register');
  const regRole = document.getElementById('reg-role');
  const regCompanyWrap = document.getElementById('reg-company-wrap');

  function switchAuthTab(isRegister) {
    tabLogin?.classList.toggle('is-active', !isRegister);
    tabReg?.classList.toggle('is-active', isRegister);
    tabLogin?.setAttribute('aria-selected', String(!isRegister));
    tabReg?.setAttribute('aria-selected', String(isRegister));
    if (paneLogin) paneLogin.hidden = isRegister;
    if (paneReg) paneReg.hidden = !isRegister;
    hideToast('auth-toast');
  }

  tabLogin?.addEventListener('click', () => switchAuthTab(false));
  tabReg?.addEventListener('click', () => switchAuthTab(true));

  regRole?.addEventListener('change', () => {
    if (regCompanyWrap) regCompanyWrap.hidden = regRole.value !== 'employer';
  });

  document.querySelectorAll('[data-demo-email]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchAuthTab(false);
      document.getElementById('login-email').value = btn.dataset.demoEmail;
      document.getElementById('login-password').value = 'password123';
      showToast('auth-toast', `Filled credentials for ${btn.dataset.demoEmail}. Submit Sign in to enter the workspace.`);
    });
  });

  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (res.success && res.data?.token) {
      Auth.setToken(res.data.token);
      Auth.setUser(res.data);
      redirectByRole(res.data.role);
      return;
    }

    if (res.offline) {
      const demo = MOCK_DATA.users.find(u => u.email === email) || { _id: 'demo', name: email.split('@')[0], email, role: email.includes('hr') || email.includes('employer') ? 'employer' : email.includes('admin') ? 'admin' : 'candidate' };
      Auth.setToken('preview-token');
      Auth.setUser(demo);
      redirectByRole(demo.role);
      return;
    }

    showToast('auth-toast', res.message || 'Sign in failed. Check email and password.', 'err');
  });

  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const role = document.getElementById('reg-role').value;
    const companyName = document.getElementById('reg-company')?.value.trim();

    const payload = { name, email, password, role };
    if (role === 'employer' && companyName) payload.companyName = companyName;

    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (res.success && res.data?.token) {
      Auth.setToken(res.data.token);
      Auth.setUser(res.data);
      redirectByRole(res.data.role);
      return;
    }

    if (res.offline) {
      const demo = { _id: 'demo-new', name, email, role };
      Auth.setToken('preview-token');
      Auth.setUser(demo);
      redirectByRole(role);
      return;
    }

    showToast('auth-toast', res.message || 'Could not register account.', 'err');
  });
}

function redirectByRole(role) {
  if (role === 'employer') window.location.href = 'employer-dashboard.html';
  else if (role === 'admin') window.location.href = 'admin-dashboard.html';
  else window.location.href = 'candidate-dashboard.html';
}

/* ========================================
   Candidate Workspace
   ======================================== */
function initCandidateDashboard() {
  const navJobs = document.getElementById('nav-jobs');
  const navApps = document.getElementById('nav-apps');
  const navResumes = document.getElementById('nav-resumes');

  const secJobs = document.getElementById('section-jobs');
  const secApps = document.getElementById('section-applications');
  const secResumes = document.getElementById('section-resumes');
  const searchBar = document.getElementById('search-bar');

  function switchTab(activeNav, activeSec, showSearch = false) {
    [navJobs, navApps, navResumes].forEach(n => {
      n?.classList.remove('is-active');
      n?.setAttribute('aria-selected', 'false');
    });
    [secJobs, secApps, secResumes].forEach(s => { if (s) s.hidden = true; });

    activeNav?.classList.add('is-active');
    activeNav?.setAttribute('aria-selected', 'true');
    if (activeSec) activeSec.hidden = false;
    if (searchBar) searchBar.hidden = !showSearch;
    hideToast('candidate-toast');
  }

  navJobs?.addEventListener('click', () => switchTab(navJobs, secJobs, true));
  navApps?.addEventListener('click', () => { switchTab(navApps, secApps, false); loadApplications(); });
  navResumes?.addEventListener('click', () => { switchTab(navResumes, secResumes, false); loadResumes(); });

  document.getElementById('btn-upload-resume')?.addEventListener('click', () => {
    switchTab(navResumes, secResumes, false);
    loadResumes();
  });

  document.getElementById('search-input')?.addEventListener('input', debounce(loadJobs, 260));
  document.getElementById('location-select')?.addEventListener('change', loadJobs);
  document.getElementById('type-select')?.addEventListener('change', loadJobs);

  setupApplyModal();
  setupResumeUpload();

  loadJobs();
  loadApplications(true);
  loadResumes(true);
}

async function loadJobs() {
  const grid = document.getElementById('jobs-grid');
  if (!grid) return;

  const keyword = (document.getElementById('search-input')?.value || '').trim();
  const location = document.getElementById('location-select')?.value || '';
  const jobType = document.getElementById('type-select')?.value || '';

  const params = new URLSearchParams();
  if (keyword) params.set('keyword', keyword);
  if (location) params.set('location', location);
  if (jobType) params.set('jobType', jobType);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await apiFetch(`/jobs${query}`);
  let jobs = (res.success && Array.isArray(res.data)) ? res.data : null;

  if (!jobs) {
    jobs = MOCK_DATA.jobs.filter(j => {
      const kwOk = !keyword || `${j.title} ${j.description} ${(j.skills || []).join(' ')}`.toLowerCase().includes(keyword.toLowerCase());
      const locOk = !location || (j.location || '').toLowerCase().includes(location.toLowerCase());
      const typeOk = !jobType || j.jobType === jobType;
      return kwOk && locOk && typeOk;
    });
  }

  const statJobs = document.getElementById('stat-open-jobs');
  if (statJobs) statJobs.textContent = String(jobs.length);

  if (jobs.length === 0) {
    grid.innerHTML = `<div class="ws-empty" style="grid-column: 1 / -1;"><h3>No matching roles</h3><p>Clear one of the search filters to see all open positions.</p></div>`;
    return;
  }

  grid.innerHTML = jobs.map(j => `
    <article class="ws-card">
      <div class="ws-card__top">
        <div>
          <h3 class="ws-card__title">${escapeHtml(j.title)}</h3>
          <div class="ws-card__sub">${escapeHtml(j.employer?.companyName || 'Verified Employer')}</div>
        </div>
        <span class="ws-badge ws-badge--open">${escapeHtml(j.jobType || 'full-time')}</span>
      </div>
      <div class="ws-meta">
        <span>${escapeHtml(j.location || 'Remote')}</span>
        <span>${formatSalary(j.salaryMin, j.salaryMax)}</span>
        ${j.experienceRequired != null ? `<span>${escapeHtml(String(j.experienceRequired))}+ yrs</span>` : ''}
      </div>
      <p class="ws-card__body">${escapeHtml(j.description)}</p>
      <div class="ws-card__foot">
        <div class="ws-tags">
          ${(j.skills || []).map(s => `<span class="ws-tag">${escapeHtml(s)}</span>`).join('')}
        </div>
        <button class="btn btn--primary btn-apply-trigger" type="button" data-id="${escapeHtml(j._id)}" data-title="${escapeHtml(j.title)}">Apply with resume</button>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.btn-apply-trigger').forEach(btn => {
    btn.addEventListener('click', () => openApplyModal(btn.dataset.id, btn.dataset.title));
  });
}

async function loadApplications(statsOnly = false) {
  const container = document.getElementById('applications-list');
  const res = await apiFetch('/applications/me');
  const apps = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.applications;

  const statApps = document.getElementById('stat-apps-count');
  const statShort = document.getElementById('stat-shortlisted-count');
  if (statApps) statApps.textContent = String(apps.length);
  if (statShort) {
    const activeShort = apps.filter(a => ['shortlisted', 'interview', 'hired'].includes(a.status)).length;
    statShort.textContent = String(activeShort);
  }

  if (statsOnly || !container) return;

  if (apps.length === 0) {
    container.innerHTML = `<div class="ws-empty"><h3>No applications yet</h3><p>Apply to an open role and your hiring stage timeline will appear here.</p></div>`;
    return;
  }

  container.innerHTML = apps.map(a => `
    <article class="ws-card">
      <div class="ws-card__top">
        <div>
          <h3 class="ws-card__title">${escapeHtml(a.job?.title || 'Role')}</h3>
          <div class="ws-card__sub">${escapeHtml(a.job?.employer?.companyName || 'Employer')}</div>
        </div>
        <span class="ws-badge ws-badge--${escapeHtml(a.status)}">${escapeHtml(formatStage(a.status))}</span>
      </div>
      <div class="ws-meta">
        <span>${escapeHtml(a.job?.location || 'Remote')}</span>
        <span>Applied ${formatDate(a.createdAt)}</span>
      </div>
      <p class="ws-card__body">${escapeHtml(a.coverLetter || 'No cover letter attached.')}</p>
      ${Array.isArray(a.statusHistory) && a.statusHistory.length ? `
        <div class="ws-tags">
          ${a.statusHistory.map(h => `<span class="ws-tag">${escapeHtml(formatStage(h.status))} &middot; ${formatDate(h.changedAt)}</span>`).join('')}
        </div>
      ` : ''}
    </article>
  `).join('');
}

async function loadResumes(statsOnly = false) {
  const container = document.getElementById('resumes-list');
  const select = document.getElementById('apply-resume-select');

  const res = await apiFetch('/resumes');
  const resumes = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.resumes;

  const statRes = document.getElementById('stat-resumes-count');
  if (statRes) statRes.textContent = String(resumes.length);

  if (select) {
    select.innerHTML = resumes.length
      ? resumes.map(r => `<option value="${escapeHtml(r._id)}" ${r.isDefault ? 'selected' : ''}>${escapeHtml(r.fileName)}${r.isDefault ? ' (Default)' : ''}</option>`).join('')
      : '<option value="">Upload a resume in Resume Manager first</option>';
  }

  if (statsOnly || !container) return;

  if (resumes.length === 0) {
    container.innerHTML = `<div class="ws-empty"><h3>No resumes stored</h3><p>Upload a PDF, DOC or DOCX file up to 5 MB above.</p></div>`;
    return;
  }

  container.innerHTML = resumes.map(r => {
    const isPdf = (r.fileName || '').toLowerCase().endsWith('.pdf');
    const iconSrc = isPdf ? 'assets/icons/pdf.svg' : 'assets/icons/docx.svg';
    const kb = r.size ? `${Math.round(r.size / 1024)} KB` : 'Saved';
    return `
      <div class="ws-resume-row">
        <div class="ws-resume-row__left">
          <div class="ws-resume-row__ico"><img src="${iconSrc}" alt=""></div>
          <div>
            <div class="ws-card__title">${escapeHtml(r.fileName)} ${r.isDefault ? '<span class="ws-badge ws-badge--open">Default</span>' : ''}</div>
            <div class="ws-card__sub">${escapeHtml(kb)} &middot; Uploaded ${formatDate(r.uploadedAt)}</div>
          </div>
        </div>
        <div style="display:flex;gap:var(--s-2);align-items:center;">
          ${r.filePath ? `<a class="btn btn--secondary" href="/${escapeHtml(r.filePath.replace(/^\/+/, ''))}" target="_blank" rel="noopener">Open file</a>` : ''}
          <button class="btn btn--secondary btn-delete-resume" type="button" data-id="${escapeHtml(r._id)}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.btn-delete-resume').forEach(btn => {
    btn.addEventListener('click', async () => {
      const del = await apiFetch(`/resumes/${btn.dataset.id}`, { method: 'DELETE' });
      if (del.success) {
        showToast('candidate-toast', 'Resume deleted.');
        loadResumes();
      } else if (del.offline) {
        MOCK_DATA.resumes = MOCK_DATA.resumes.filter(r => r._id !== btn.dataset.id);
        showToast('candidate-toast', 'Resume removed in preview mode.');
        loadResumes();
      } else {
        showToast('candidate-toast', del.message || 'Sign in as a candidate to delete saved resumes.', 'err');
      }
    });
  });
}

function setupResumeUpload() {
  const form = document.getElementById('upload-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('resume-file');
    const isDefault = document.getElementById('resume-default')?.checked ?? true;
    const file = input?.files?.[0];
    if (!file) {
      showToast('candidate-toast', 'Choose a PDF, DOC or DOCX file first.', 'err');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('candidate-toast', 'File exceeds the 5 MB upload limit.', 'err');
      return;
    }

    const fd = new FormData();
    fd.append('resume', file);
    fd.append('isDefault', String(isDefault));

    const res = await apiFetch('/resumes', { method: 'POST', body: fd });
    if (res.success) {
      form.reset();
      showToast('candidate-toast', `${file.name} uploaded and stored.`);
      loadResumes();
    } else if (res.offline) {
      if (isDefault) MOCK_DATA.resumes.forEach(r => { r.isDefault = false; });
      MOCK_DATA.resumes.unshift({
        _id: `res-${Date.now()}`,
        fileName: file.name,
        size: file.size,
        isDefault: isDefault || MOCK_DATA.resumes.length === 0,
        uploadedAt: new Date().toISOString()
      });
      form.reset();
      showToast('candidate-toast', `${file.name} added in preview mode.`);
      loadResumes();
    } else {
      showToast('candidate-toast', res.message || 'Sign in as a candidate to upload resumes.', 'err');
    }
  });
}

function setupApplyModal() {
  const modal = document.getElementById('apply-modal');
  const closeBtn = document.getElementById('modal-close-btn');
  const cancelBtn = document.getElementById('modal-cancel-btn');
  const submitBtn = document.getElementById('modal-submit-btn');

  const closeModal = () => modal?.classList.remove('is-open');
  closeBtn?.addEventListener('click', closeModal);
  cancelBtn?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  submitBtn?.addEventListener('click', async () => {
    const jobId = document.getElementById('apply-job-id').value;
    const resume = document.getElementById('apply-resume-select')?.value;
    const coverLetter = document.getElementById('apply-cover').value.trim();

    if (!coverLetter) {
      showToast('modal-toast', 'Write a short cover letter before submitting.', 'err');
      return;
    }

    const body = { coverLetter };
    if (resume) body.resume = resume;

    const res = await apiFetch(`/jobs/${jobId}/apply`, {
      method: 'POST',
      body: JSON.stringify(body)
    });

    if (res.success) {
      closeModal();
      showToast('candidate-toast', 'Application submitted and emailed to the employer.');
      loadApplications();
    } else if (res.offline) {
      const job = MOCK_DATA.jobs.find(j => j._id === jobId);
      if (MOCK_DATA.applications.some(a => a.job?._id === jobId)) {
        showToast('modal-toast', 'You have already applied for this job.', 'err');
        return;
      }
      MOCK_DATA.applications.unshift({
        _id: `app-${Date.now()}`,
        job: job || { _id: jobId, title: 'Open Role', employer: { companyName: 'Employer' }, location: 'Remote' },
        status: 'applied',
        coverLetter,
        statusHistory: [{ status: 'applied', changedAt: new Date().toISOString() }],
        createdAt: new Date().toISOString()
      });
      closeModal();
      showToast('candidate-toast', 'Application saved in preview mode.');
      loadApplications();
    } else {
      showToast('modal-toast', res.message || 'Sign in as a candidate to submit applications.', 'err');
    }
  });
}

function openApplyModal(id, title) {
  const modal = document.getElementById('apply-modal');
  document.getElementById('apply-job-id').value = id;
  document.getElementById('modal-job-title').textContent = `Apply for ${title}`;
  document.getElementById('apply-cover').value = '';
  hideToast('modal-toast');
  modal?.classList.add('is-open');
}

/* ========================================
   Employer Desk
   ======================================== */
function initEmployerDashboard() {
  const navJobs = document.getElementById('nav-jobs');
  const navPost = document.getElementById('nav-post');
  const secJobs = document.getElementById('section-jobs');
  const secPost = document.getElementById('section-post');
  const secApplicants = document.getElementById('section-applicants');

  function switchTab(activeNav, activeSec) {
    [navJobs, navPost].forEach(n => {
      n?.classList.remove('is-active');
      n?.setAttribute('aria-selected', 'false');
    });
    [secJobs, secPost, secApplicants].forEach(s => { if (s) s.hidden = true; });

    activeNav?.classList.add('is-active');
    activeNav?.setAttribute('aria-selected', 'true');
    if (activeSec) activeSec.hidden = false;
    hideToast('employer-toast');
  }

  navJobs?.addEventListener('click', () => { switchTab(navJobs, secJobs); loadEmployerJobs(); });
  navPost?.addEventListener('click', () => switchTab(navPost, secPost));
  document.getElementById('btn-new-job')?.addEventListener('click', () => switchTab(navPost, secPost));
  document.getElementById('btn-back-jobs')?.addEventListener('click', () => switchTab(navJobs, secJobs));

  document.getElementById('create-job-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const body = {
      title: document.getElementById('job-title').value.trim(),
      description: document.getElementById('job-desc').value.trim(),
      skills: document.getElementById('job-skills').value.split(',').map(s => s.trim()).filter(Boolean),
      location: document.getElementById('job-location').value.trim(),
      jobType: document.getElementById('job-type').value,
      salaryMin: Number(document.getElementById('job-sal-min').value) || undefined,
      salaryMax: Number(document.getElementById('job-sal-max').value) || undefined,
      experienceRequired: Number(document.getElementById('job-exp').value) || 0,
      deadline: document.getElementById('job-deadline').value || undefined
    };

    const res = await apiFetch('/jobs', { method: 'POST', body: JSON.stringify(body) });
    if (res.success) {
      form.reset();
      switchTab(navJobs, secJobs);
      showToast('employer-toast', `${body.title} published.`);
      loadEmployerJobs();
    } else if (res.offline) {
      MOCK_DATA.jobs.unshift({ _id: `job-${Date.now()}`, ...body, employer: { companyName: 'TechCorp Inc.' }, status: 'open' });
      form.reset();
      switchTab(navJobs, secJobs);
      showToast('employer-toast', `${body.title} added in preview mode.`);
      loadEmployerJobs();
    } else {
      showToast('employer-toast', res.message || 'Sign in as an employer to publish roles.', 'err');
    }
  });

  loadEmployerJobs();
}

async function loadEmployerJobs() {
  const container = document.getElementById('employer-jobs-list');
  if (!container) return;

  const res = await apiFetch('/jobs/employer/me');
  const jobs = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.jobs;

  const statCount = document.getElementById('stat-job-count');
  if (statCount) statCount.textContent = String(jobs.filter(j => j.status === 'open').length);

  if (jobs.length === 0) {
    container.innerHTML = `<div class="ws-empty"><h3>No job postings yet</h3><p>Publish your first open role to begin collecting resumes.</p></div>`;
    return;
  }

  container.innerHTML = jobs.map(j => `
    <article class="ws-card">
      <div class="ws-card__top">
        <div>
          <h3 class="ws-card__title">${escapeHtml(j.title)}</h3>
          <div class="ws-card__sub">${escapeHtml(j.location || 'Remote')} &middot; ${escapeHtml(j.jobType || 'full-time')} &middot; ${formatSalary(j.salaryMin, j.salaryMax)}</div>
        </div>
        <span class="ws-badge ws-badge--${j.status === 'open' ? 'open' : 'closed'}">${escapeHtml(j.status)}</span>
      </div>
      <p class="ws-card__body">${escapeHtml(j.description)}</p>
      <div class="ws-card__foot">
        <div class="ws-tags">
          ${(j.skills || []).map(s => `<span class="ws-tag">${escapeHtml(s)}</span>`).join('')}
        </div>
        <div style="display:flex;gap:var(--s-2);flex-wrap:wrap;">
          <button class="btn btn--secondary btn-toggle-job" type="button" data-id="${escapeHtml(j._id)}" data-status="${j.status === 'open' ? 'closed' : 'open'}">${j.status === 'open' ? 'Close role' : 'Reopen role'}</button>
          <button class="btn btn--primary btn-view-applicants" type="button" data-id="${escapeHtml(j._id)}" data-title="${escapeHtml(j.title)}">View applicants</button>
        </div>
      </div>
    </article>
  `).join('');

  container.querySelectorAll('.btn-view-applicants').forEach(btn => {
    btn.addEventListener('click', () => loadApplicantsForJob(btn.dataset.id, btn.dataset.title));
  });

  container.querySelectorAll('.btn-toggle-job').forEach(btn => {
    btn.addEventListener('click', async () => {
      const nextStatus = btn.dataset.status;
      const upd = await apiFetch(`/jobs/${btn.dataset.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      });
      if (upd.success) {
        showToast('employer-toast', `Job status set to ${nextStatus}.`);
        loadEmployerJobs();
      } else if (upd.offline) {
        const j = MOCK_DATA.jobs.find(item => item._id === btn.dataset.id);
        if (j) j.status = nextStatus;
        showToast('employer-toast', `Job status set to ${nextStatus} in preview mode.`);
        loadEmployerJobs();
      } else {
        showToast('employer-toast', upd.message || 'Sign in as the posting employer to edit this role.', 'err');
      }
    });
  });
}

async function loadApplicantsForJob(jobId, jobTitle) {
  document.getElementById('section-jobs').hidden = true;
  document.getElementById('section-post').hidden = true;
  const secApplicants = document.getElementById('section-applicants');
  secApplicants.hidden = false;

  document.getElementById('applicants-job-title').textContent = `Applicants for ${jobTitle}`;

  const res = await apiFetch(`/jobs/${jobId}/applications`);
  const apps = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.applications;

  const statApps = document.getElementById('stat-app-count');
  if (statApps) statApps.textContent = String(apps.length);

  const container = document.getElementById('applicants-list');
  if (apps.length === 0) {
    container.innerHTML = `<div class="ws-empty"><h3>No applicants yet</h3><p>Candidate submissions with attached resumes will appear here.</p></div>`;
    return;
  }

  container.innerHTML = apps.map(a => `
    <article class="ws-card">
      <div class="ws-card__top">
        <div>
          <h3 class="ws-card__title">${escapeHtml(a.candidate?.user?.name || 'Candidate')}</h3>
          <div class="ws-card__sub">${escapeHtml(a.candidate?.headline || a.candidate?.user?.email || 'Applicant')}</div>
        </div>
        <select class="ws-select status-select" data-app-id="${escapeHtml(a._id)}" aria-label="Update stage for ${escapeHtml(a.candidate?.user?.name || 'Candidate')}" style="width:auto;min-width:170px;">
          <option value="applied" ${a.status === 'applied' ? 'selected' : ''}>Applied</option>
          <option value="under_review" ${a.status === 'under_review' ? 'selected' : ''}>Under Review</option>
          <option value="shortlisted" ${a.status === 'shortlisted' ? 'selected' : ''}>Shortlisted</option>
          <option value="interview" ${a.status === 'interview' ? 'selected' : ''}>Interview</option>
          <option value="hired" ${a.status === 'hired' ? 'selected' : ''}>Hired</option>
          <option value="rejected" ${a.status === 'rejected' ? 'selected' : ''}>Rejected</option>
        </select>
      </div>
      <p class="ws-card__body">${escapeHtml(a.coverLetter || 'No cover letter provided.')}</p>
      <div class="ws-card__foot">
        <div class="ws-meta">
          <span>Resume: ${escapeHtml(a.resume?.fileName || 'Default resume')}</span>
          <span>Applied ${formatDate(a.createdAt)}</span>
        </div>
        ${a.resume?.filePath ? `<a class="btn btn--secondary" href="/${escapeHtml(a.resume.filePath.replace(/^\/+/, ''))}" target="_blank" rel="noopener">Open resume</a>` : ''}
      </div>
    </article>
  `).join('');

  container.querySelectorAll('.status-select').forEach(sel => {
    sel.addEventListener('change', async (e) => {
      const appId = e.target.dataset.appId;
      const status = e.target.value;
      const upd = await apiFetch(`/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      if (upd.success) {
        showToast('employer-toast', `Stage updated to ${formatStage(status)} and candidate notified.`);
      } else if (upd.offline) {
        const app = MOCK_DATA.applications.find(item => item._id === appId);
        if (app) app.status = status;
        showToast('employer-toast', `Stage updated to ${formatStage(status)} in preview mode.`);
      } else {
        showToast('employer-toast', upd.message || 'Sign in as the employer to update stages.', 'err');
      }
    });
  });
}

/* ========================================
   Admin Console
   ======================================== */
function initAdminDashboard() {
  const navOverview = document.getElementById('nav-overview');
  const navUsers = document.getElementById('nav-users');
  const navApps = document.getElementById('nav-apps');

  const secOverview = document.getElementById('section-overview');
  const secUsers = document.getElementById('section-users');
  const secApps = document.getElementById('section-applications');

  function switchTab(activeNav, activeSec) {
    [navOverview, navUsers, navApps].forEach(n => {
      n?.classList.remove('is-active');
      n?.setAttribute('aria-selected', 'false');
    });
    [secOverview, secUsers, secApps].forEach(s => { if (s) s.hidden = true; });

    activeNav?.classList.add('is-active');
    activeNav?.setAttribute('aria-selected', 'true');
    if (activeSec) activeSec.hidden = false;
    hideToast('admin-toast');
  }

  navOverview?.addEventListener('click', () => { switchTab(navOverview, secOverview); loadAdminReports(); });
  navUsers?.addEventListener('click', () => { switchTab(navUsers, secUsers); loadAdminUsers(); });
  navApps?.addEventListener('click', () => { switchTab(navApps, secApps); loadAdminApplications(); });

  loadAdminReports();
}

async function loadAdminReports() {
  const res = await apiFetch('/admin/reports');
  const data = (res.success && res.data) ? res.data : MOCK_DATA.reports;

  const elUsers = document.getElementById('stat-total-users');
  const elJobs = document.getElementById('stat-total-jobs');
  const elApps = document.getElementById('stat-total-apps');
  if (elUsers) elUsers.textContent = String(data.totalUsers ?? 0);
  if (elJobs) elJobs.textContent = String(data.totalJobs ?? 0);
  if (elApps) elApps.textContent = String(data.totalApplications ?? 0);

  const breakdownList = document.getElementById('status-breakdown-list');
  if (breakdownList) {
    const items = data.statusBreakdown || [];
    const maxCount = Math.max(1, ...items.map(i => i.count || 0));
    breakdownList.innerHTML = items.length ? items.map(b => `
      <div class="ws-bar-row">
        <div class="ws-bar-row__head">
          <span>${escapeHtml(formatStage(b._id))}</span>
          <strong>${b.count}</strong>
        </div>
        <div class="ws-bar-track"><div class="ws-bar-fill" style="width:${Math.round((b.count / maxCount) * 100)}%"></div></div>
      </div>
    `).join('') : '<p class="muted">No application stage data available.</p>';
  }

  const locationList = document.getElementById('top-locations-list');
  if (locationList) {
    const locs = data.topLocations || [];
    const maxLoc = Math.max(1, ...locs.map(l => l.count || 0));
    locationList.innerHTML = locs.length ? locs.map(l => `
      <div class="ws-bar-row">
        <div class="ws-bar-row__head">
          <span>${escapeHtml(l._id || 'Unspecified')}</span>
          <strong>${l.count} role${l.count === 1 ? '' : 's'}</strong>
        </div>
        <div class="ws-bar-track"><div class="ws-bar-fill" style="width:${Math.round((l.count / maxLoc) * 100)}%"></div></div>
      </div>
    `).join('') : '<p class="muted">No location metrics available.</p>';
  }
}

async function loadAdminUsers() {
  const body = document.getElementById('users-table-body');
  if (!body) return;

  const res = await apiFetch('/admin/users');
  const users = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.users;

  body.innerHTML = users.map(u => `
    <tr>
      <td><strong>${escapeHtml(u.name)}</strong></td>
      <td>${escapeHtml(u.email)}</td>
      <td><span class="ws-tag">${escapeHtml(u.role)}</span></td>
      <td><span class="ws-badge ws-badge--${u.isActive ? 'open' : 'inactive'}">${u.isActive ? 'Active' : 'Inactive'}</span></td>
      <td><button class="btn btn--secondary btn-toggle-status" type="button" data-id="${escapeHtml(u._id)}">${u.isActive ? 'Deactivate' : 'Activate'}</button></td>
    </tr>
  `).join('');

  body.querySelectorAll('.btn-toggle-status').forEach(btn => {
    btn.addEventListener('click', async () => {
      const upd = await apiFetch(`/admin/users/${btn.dataset.id}/status`, { method: 'PATCH' });
      if (upd.success) {
        showToast('admin-toast', 'User activation status updated.');
        loadAdminUsers();
      } else if (upd.offline) {
        const u = MOCK_DATA.users.find(item => item._id === btn.dataset.id);
        if (u) u.isActive = !u.isActive;
        showToast('admin-toast', 'User status toggled in preview mode.');
        loadAdminUsers();
      } else {
        showToast('admin-toast', upd.message || 'Sign in as admin to manage user accounts.', 'err');
      }
    });
  });
}

async function loadAdminApplications() {
  const body = document.getElementById('admin-apps-table-body');
  if (!body) return;

  const res = await apiFetch('/admin/applications');
  const apps = (res.success && Array.isArray(res.data)) ? res.data : MOCK_DATA.applications;

  body.innerHTML = apps.map(a => `
    <tr>
      <td><strong>${escapeHtml(a.job?.title || 'Position')}</strong></td>
      <td>${escapeHtml(a.candidate?.user?.name || 'Candidate')}</td>
      <td><span class="ws-badge ws-badge--${escapeHtml(a.status)}">${escapeHtml(formatStage(a.status))}</span></td>
      <td>${formatDate(a.createdAt)}</td>
    </tr>
  `).join('');
}

/* ========================================
   Helpers
   ======================================== */
function formatSalary(min, max) {
  if (!min && !max) return 'Salary unlisted';
  if (min && max) return `$${Number(min).toLocaleString()} - $${Number(max).toLocaleString()}`;
  return min ? `From $${Number(min).toLocaleString()}` : `Up to $${Number(max).toLocaleString()}`;
}

function formatStage(s) {
  if (!s) return 'Applied';
  return String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatDate(d) {
  if (!d) return 'Recent';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
