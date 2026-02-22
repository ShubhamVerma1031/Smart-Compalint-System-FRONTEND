// ==================== CONFIG ====================
// Backend URL is set by config.js (injected at build time by Netlify)
const BASE_URL = window.BACKEND_URL || 'http://localhost:8080';

function resolveImageUrl(imageUrl) {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
  const normalised = imageUrl.replace(/\\/g, '/');
  return BASE_URL + '/' + normalised.replace(/^\/+/, '');
}

// ==================== AUTH HELPERS ====================
function getToken() { return localStorage.getItem('token'); }
function getRole()  { return localStorage.getItem('role'); }
function getEmail() { return localStorage.getItem('email'); }
function isLoggedIn() { return !!getToken(); }
function logout() { localStorage.clear(); showPage('login'); }

// ==================== API HELPERS ====================
async function apiCall(method, endpoint, body = null) {
  const headers = { 'Authorization': `Bearer ${getToken()}`, 'Content-Type': 'application/json' };
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  let res;
  try { res = await fetch(BASE_URL + endpoint, options); }
  catch (e) { throw new Error('Cannot connect to server. Is the backend running?'); }
  if (res.status === 401) { logout(); return null; }
  const data = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error("You don't have permission for this action.");
  if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
  return data;
}

async function apiCallNoAuth(method, endpoint, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  let res;
  try { res = await fetch(BASE_URL + endpoint, options); }
  catch (e) { throw new Error('Cannot connect to server. Is the backend running?'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
  return data;
}

async function apiCallMultipart(method, endpoint, formData) {
  const headers = { 'Authorization': `Bearer ${getToken()}` };
  let res;
  try { res = await fetch(BASE_URL + endpoint, { method, headers, body: formData }); }
  catch (e) { throw new Error('Cannot connect to server. Is the backend running?'); }
  if (res.status === 401) { logout(); return null; }
  const data = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error("You don't have permission for this action.");
  if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
  return data;
}

// ==================== UI HELPERS ====================
function showPage(page) {
  ['page-login','page-register','page-app'].forEach(id =>
    document.getElementById(id).style.display = 'none');
  if (page === 'login')    document.getElementById('page-login').style.display = 'flex';
  if (page === 'register') document.getElementById('page-register').style.display = 'flex';
  if (page === 'app')      document.getElementById('page-app').style.display = 'block';
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() { document.getElementById('sidebar').classList.toggle('open'); }

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.style.display = 'block';
  if (type === 'success') setTimeout(() => { el.style.display = 'none'; }, 4000);
}
function hideAlert(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }

function showPageAlert(id, msg, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `page-alert alert alert-${type}`;
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getStatusStep(status) {
  if (status === 'PENDING') return 1;
  if (status === 'IN_PROGRESS') return 2;
  if (status === 'RESOLVED') return 3;
  return 1;
}

function statusBadge(status) {
  const map = { PENDING: 'badge-pending', IN_PROGRESS: 'badge-inprogress', RESOLVED: 'badge-resolved' };
  const labels = { PENDING: 'Pending', IN_PROGRESS: 'In Progress', RESOLVED: 'Resolved' };
  return `<span class="badge ${map[status] || 'badge-pending'}">${labels[status] || status}</span>`;
}

function roleBadge(role) {
  const map = { ADMIN: 'badge-admin', OFFICER: 'badge-officer', CITIZEN: 'badge-citizen' };
  return `<span class="badge ${map[role] || ''}">${role}</span>`;
}

function setBreadcrumb(label) { document.getElementById('breadcrumb-current').textContent = label; }
function setMainContent(html) { document.getElementById('main-body').innerHTML = html; }
function setLoading() {
  setMainContent(`<div class="complaints-grid">${Array(4).fill('<div class="skeleton skeleton-card"></div>').join('')}</div>`);
}

function animateCount(el, target) {
  let start = 0;
  const step = Math.max(1, Math.floor(target / 40));
  const interval = Math.floor(800 / (target / step || 1));
  const timer = setInterval(() => {
    start = Math.min(start + step, target);
    el.textContent = start;
    if (start >= target) clearInterval(timer);
  }, interval);
}

function statusTrackHTML(status) {
  const step = getStatusStep(status);
  return `
  <div class="status-track">
    <div class="track-step done"><div class="track-dot done"></div><span>Pending</span></div>
    <div class="track-line"><div class="fill ${step >= 2 ? 'active' + (step === 3 ? ' green' : '') : ''}"></div></div>
    <div class="track-step ${step >= 2 ? 'done' : ''}">
      <div class="track-dot ${step >= 2 ? 'done ' + (step === 3 ? 'green' : 'blue') : ''}"></div>
      <span>In Progress</span>
    </div>
    <div class="track-line"><div class="fill ${step >= 3 ? 'active green' : ''}"></div></div>
    <div class="track-step ${step >= 3 ? 'done' : ''}">
      <div class="track-dot ${step >= 3 ? 'done green' : ''}"></div>
      <span>Resolved</span>
    </div>
  </div>`;
}

function complaintCardHTML(c, forOfficer = false) {
  const dept = c.department || 'Not Assigned';
  const imgSrc = resolveImageUrl(c.imageUrl);
  const workImgSrc = resolveImageUrl(c.workDoneImageUrl);
  const imageHTML = imgSrc
    ? `<img class="complaint-image" src="${escHtml(imgSrc)}" alt="Complaint image"
         onclick="openLightbox('${escHtml(imgSrc)}')" onerror="this.style.display='none'" />`
    : '';
  const workDoneHTML = workImgSrc
    ? `<div style="margin-top:10px;font-size:12px;color:var(--green);font-weight:600;">✅ Work done image:
        <img src="${escHtml(workImgSrc)}" style="display:block;width:100%;max-height:120px;object-fit:cover;border-radius:6px;margin-top:4px;cursor:pointer;"
          onclick="openLightbox('${escHtml(workImgSrc)}')" onerror="this.style.display='none'" /></div>`
    : '';

  const officerControls = forOfficer ? `
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--off-white);">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <select id="stat-sel-${c.id}" style="padding:6px 10px;border:1.5px solid var(--border);border-radius:7px;font-size:13px;background:var(--white);color:var(--text);">
          <option value="PENDING" ${c.status==='PENDING'?'selected':''}>Pending</option>
          <option value="IN_PROGRESS" ${c.status==='IN_PROGRESS'?'selected':''}>In Progress</option>
          <option value="RESOLVED" ${c.status==='RESOLVED'?'selected':''}>Resolved</option>
        </select>
        <button class="btn btn-sm btn-amber" onclick="openOfficerUpdateModal(${c.id}, '${c.status}')">🔄 Update Status</button>
      </div>
      ${workDoneHTML}
    </div>` : workDoneHTML;

  return `
  <div class="complaint-card">
    ${imageHTML}
    <div class="complaint-card-header">
      <div class="complaint-title">${escHtml(c.title)}</div>
      ${statusBadge(c.status)}
    </div>
    <div class="complaint-meta">
      <span>🗂 <span class="badge badge-category">${escHtml(c.category || 'General')}</span></span>
      <span>📍 ${escHtml(c.location || '—')}</span>
      <span>🏢 ${escHtml(dept)}</span>
      <span>📅 ${formatDate(c.createdAt)}</span>
      ${c.userEmail ? `<span>👤 ${escHtml(c.userEmail)}</span>` : ''}
    </div>
    ${officerControls}
    ${statusTrackHTML(c.status)}
  </div>`;
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ==================== LIGHTBOX ====================
function openLightbox(src) {
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox-overlay').classList.add('open');
}
function closeLightbox() {
  document.getElementById('lightbox-overlay').classList.remove('open');
  document.getElementById('lightbox-img').src = '';
}

// ==================== MODAL ====================
function openModal(title, bodyHTML) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  document.getElementById('modal-overlay').classList.add('open');
}
function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }
function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
}

// ==================== SIDEBAR ====================
function setupSidebar() {
  const email = getEmail() || '';
  const role = getRole() || '';
  document.getElementById('sidebar-email').textContent = email;
  const rb = document.getElementById('sidebar-role-badge');
  rb.textContent = role;
  rb.className = `user-role-badge badge ${roleBadge(role).match(/class="badge ([^"]+)"/)?.[1] || ''}`;

  const nav = document.getElementById('sidebar-nav');
  let items = [];
  if (role === 'CITIZEN') {
    items = [
      { icon: '📋', label: 'My Complaints', action: 'loadMyComplaints()' },
      { icon: '➕', label: 'Submit Complaint', action: 'loadSubmitComplaint()' },
      { icon: '👤', label: 'My Profile', action: 'loadProfile()' },
    ];
  } else if (role === 'ADMIN') {
    items = [
      { icon: '🏠', label: 'Overview', action: 'loadAdminOverview()' },
      { icon: '📋', label: 'All Complaints', action: 'loadAllComplaints()' },
      { icon: '🏢', label: 'Departments', action: 'loadDepartments()' },
      { icon: '👥', label: 'Users', action: 'loadUsers()' },
      { icon: '👤', label: 'My Profile', action: 'loadProfile()' },
    ];
  } else if (role === 'OFFICER') {
    items = [
      { icon: '📋', label: 'My Complaints', action: 'loadMyComplaints()' },
      { icon: '👤', label: 'My Profile', action: 'loadProfile()' },
    ];
  }
  nav.innerHTML = items.map(it => `
    <button class="nav-item" onclick="${it.action}; setActiveNav(this)">
      <span class="nav-icon">${it.icon}</span> ${it.label}
    </button>`).join('');
}

function setActiveNav(el) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
}

// ==================== AUTH HANDLERS ====================
async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  hideAlert('login-alert');
  if (!email || !password) { showAlert('login-alert', 'Please fill in all fields.'); return; }
  const btn = document.getElementById('login-btn');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Logging in...';
  try {
    const data = await apiCallNoAuth('POST', '/api/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('email', data.email);
    localStorage.setItem('role', data.role);
    showPage('app');
    setupSidebar();
    initDashboard();
  } catch (e) {
    showAlert('login-alert', e.message);
  } finally {
    btn.disabled = false; btn.innerHTML = 'Login';
  }
}

async function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  hideAlert('register-alert');
  if (!name || !email || !password) { showAlert('register-alert', 'Please fill in all fields.'); return; }
  if (password.length < 6) { showAlert('register-alert', 'Password must be at least 6 characters.'); return; }
  const btn = document.getElementById('register-btn');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Registering...';
  try {
    // Always registers as CITIZEN — no role sent
    await apiCallNoAuth('POST', '/api/auth/register', { name, email, password });
    showAlert('register-alert', 'Account created! Redirecting to login...', 'success');
    setTimeout(() => showPage('login'), 1500);
  } catch (e) {
    showAlert('register-alert', e.message);
  } finally {
    btn.disabled = false; btn.innerHTML = 'Create Account';
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (document.getElementById('page-login').style.display !== 'none') handleLogin();
    if (document.getElementById('page-register').style.display !== 'none') handleRegister();
  }
});

// ==================== INIT ====================
function initDashboard() {
  const role = getRole();
  if (role === 'ADMIN') loadAdminOverview();
  else loadMyComplaints();
}

function init() {
  if (!isLoggedIn()) { showPage('login'); return; }
  showPage('app'); setupSidebar(); initDashboard();
}
window.onload = init;

// ==================== MY COMPLAINTS (CITIZEN + OFFICER) ====================
let myPage = 0;

async function loadMyComplaints() {
  const role = getRole();
  setBreadcrumb(role === 'OFFICER' ? 'Department Complaints' : 'My Complaints');
  myPage = 0;
  await fetchMyComplaints(myPage);
}

async function fetchMyComplaints(page) {
  setLoading();
  const isOfficer = getRole() === 'OFFICER';
  try {
    const data = await apiCall('GET', `/api/complaints/my?page=${page}&size=6`);
    if (!data) return;
    if (!data.content || data.content.length === 0) {
      setMainContent(`
        <div class="section-header">
          <div><h2 class="section-title">${isOfficer ? 'Department Complaints' : 'My Complaints'}</h2></div>
          ${!isOfficer ? `<button class="btn btn-navy" onclick="loadSubmitComplaint()">➕ Submit New</button>` : ''}
        </div>
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>${isOfficer ? 'No complaints in your department yet' : 'No complaints yet'}</h3>
          <p>${isOfficer ? 'Complaints assigned to your department will appear here.' : 'Submit a complaint to get started.'}</p>
        </div>`);
      return;
    }
    const cards = data.content.map(c => complaintCardHTML(c, isOfficer)).join('');
    const paginationInfo = `Showing page ${data.number + 1} of ${data.totalPages} (${data.totalElements} total)`;
    setMainContent(`
      <div class="section-header">
        <div>
          <h2 class="section-title">${isOfficer ? 'Department Complaints' : 'My Complaints'}</h2>
          <div class="section-subtitle">${paginationInfo}</div>
        </div>
        ${!isOfficer ? `<button class="btn btn-navy" onclick="loadSubmitComplaint()">➕ Submit New</button>` : ''}
      </div>
      <div id="alert-my" class="page-alert"></div>
      <div class="complaints-grid">${cards}</div>
      <div class="pagination">
        <button class="btn btn-outline" onclick="changeMyPage(-1)" ${data.first ? 'disabled' : ''}>← Previous</button>
        <span class="page-info">${paginationInfo}</span>
        <button class="btn btn-outline" onclick="changeMyPage(1)" ${data.last ? 'disabled' : ''}>Next →</button>
      </div>`);
  } catch (e) {
    setMainContent(`<div class="card"><div class="alert alert-error" style="display:block;">${e.message}</div></div>`);
  }
}

function changeMyPage(dir) { myPage += dir; fetchMyComplaints(myPage); }

// ==================== OFFICER: UPDATE STATUS WITH WORK DONE IMAGE ====================
let _officerWorkFile = null;

function openOfficerUpdateModal(complaintId, currentStatus) {
  _officerWorkFile = null;
  openModal('Update Complaint Status', `
    <div class="form-group">
      <label>New Status</label>
      <select id="officer-status-sel">
        <option value="PENDING" ${currentStatus==='PENDING'?'selected':''}>Pending</option>
        <option value="IN_PROGRESS" ${currentStatus==='IN_PROGRESS'?'selected':''}>In Progress</option>
        <option value="RESOLVED" ${currentStatus==='RESOLVED'?'selected':''}>Resolved</option>
      </select>
    </div>
    <div class="form-group">
      <label>Work Done Image <span style="font-weight:400;text-transform:none;letter-spacing:0">(optional)</span></label>
      <div class="file-upload-area" id="officer-upload-area" style="padding:16px;"
        ondragover="event.preventDefault();this.classList.add('drag-over')"
        ondragleave="this.classList.remove('drag-over')"
        ondrop="officerHandleDrop(event)">
        <input type="file" id="officer-work-image" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;" onchange="officerHandleFileSelect(event)"/>
        <div id="officer-upload-placeholder" style="pointer-events:none;">
          <div style="font-size:22px;">📸</div>
          <div style="font-size:13px;color:var(--text-sm);"><strong style="color:var(--amber);">Click</strong> or drag image here</div>
        </div>
      </div>
      <div class="image-preview-wrap" id="officer-preview-wrap">
        <img id="officer-preview-img" src="" alt="Preview"/>
        <button class="image-preview-remove" onclick="officerRemoveFile()">✕</button>
      </div>
    </div>
    <div id="officer-update-alert" class="alert"></div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-navy" onclick="handleOfficerUpdateStatus(${complaintId})">💾 Save</button>
    </div>`);
}

function officerHandleDrop(e) {
  e.preventDefault();
  document.getElementById('officer-upload-area').classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) officerApplyFile(file);
}
function officerHandleFileSelect(e) {
  const file = e.target.files[0];
  if (file) officerApplyFile(file);
}
function officerApplyFile(file) {
  if (!file.type.startsWith('image/')) { alert('Please select an image file.'); return; }
  if (file.size > 5 * 1024 * 1024) { alert('Image must be under 5 MB.'); return; }
  _officerWorkFile = file;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('officer-preview-img').src = ev.target.result;
    document.getElementById('officer-preview-wrap').classList.add('visible');
    document.getElementById('officer-upload-placeholder').style.display = 'none';
  };
  reader.readAsDataURL(file);
}
function officerRemoveFile() {
  _officerWorkFile = null;
  document.getElementById('officer-work-image').value = '';
  document.getElementById('officer-preview-img').src = '';
  document.getElementById('officer-preview-wrap').classList.remove('visible');
  document.getElementById('officer-upload-placeholder').style.display = '';
}

async function handleOfficerUpdateStatus(complaintId) {
  const status = document.getElementById('officer-status-sel').value;
  hideAlert('officer-update-alert');
  try {
    if (_officerWorkFile) {
      const fd = new FormData();
      fd.append('status', status);
      fd.append('workDoneImage', _officerWorkFile);
      await apiCallMultipart('POST', `/api/complaints/${complaintId}/update-status`, fd);
    } else {
      await apiCall('PUT', `/api/complaints/${complaintId}/status?status=${status}`);
    }
    closeModal();
    await fetchMyComplaints(myPage);
  } catch (e) {
    showAlert('officer-update-alert', e.message);
  }
}

// ==================== CITIZEN: SUBMIT COMPLAINT ====================
let _selectedFile = null;
let _allDepts = [];

async function loadSubmitComplaint() {
  _selectedFile = null;
  setBreadcrumb('Submit Complaint');
  // Load departments to build category options that match dept names
  try { _allDepts = await apiCall('GET', '/api/departments') || []; } catch { _allDepts = []; }

  // Build category options: fixed categories + department names
  const fixedCats = ['Roads', 'Water', 'Electricity', 'Sanitation', 'Public Safety', 'Other'];
  const deptNames = _allDepts.map(d => d.name).filter(n => !fixedCats.includes(n));
  const allCats = [...fixedCats, ...deptNames];
  const catOptions = allCats.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');

  setMainContent(`
    <div style="max-width:640px;">
      <div class="section-header">
        <h2 class="section-title">Submit a New Complaint</h2>
      </div>
      <div class="card">
        <div id="submit-alert" class="alert"></div>
        <div class="form-grid">
          <div class="form-group full">
            <label>Complaint Title *</label>
            <input type="text" id="sub-title" placeholder="Brief title of the issue"/>
          </div>
          <div class="form-group">
            <label>Department / Category
              <span style="font-weight:400;text-transform:none;letter-spacing:0;color:var(--green);"> — auto-routes to matching dept</span>
            </label>
            <select id="sub-category">${catOptions}</select>
          </div>
          <div class="form-group">
            <label>Location</label>
            <input type="text" id="sub-location" placeholder="Area / address"/>
          </div>
          <div class="form-group full">
            <label>Description * <span style="font-weight:400;text-transform:none;letter-spacing:0">(min 20 chars)</span></label>
            <textarea id="sub-desc" rows="5" placeholder="Describe the issue in detail..."></textarea>
          </div>
          <div class="form-group full">
            <label>Photo / Image <span style="font-weight:400;text-transform:none;letter-spacing:0">(optional)</span></label>
            <div class="file-upload-area" id="file-upload-area"
              ondragover="handleDragOver(event)"
              ondragleave="handleDragLeave(event)"
              ondrop="handleDrop(event)">
              <input type="file" id="sub-image" accept="image/*" onchange="handleFileSelect(event)"/>
              <div id="upload-placeholder">
                <div class="file-upload-icon">📷</div>
                <div class="file-upload-text"><strong>Click to upload</strong> or drag & drop</div>
                <div class="file-upload-hint">PNG, JPG, WEBP — max 5 MB</div>
              </div>
            </div>
            <div class="image-preview-wrap" id="image-preview-wrap">
              <img id="image-preview" src="" alt="Preview"/>
              <button class="image-preview-remove" onclick="removeSelectedFile()" title="Remove image">✕</button>
            </div>
          </div>
        </div>
        <button class="btn btn-navy" id="submit-complaint-btn" onclick="handleSubmitComplaint()" style="margin-top:4px;">
          Submit Complaint
        </button>
      </div>
    </div>`);
}

function handleDragOver(e) { e.preventDefault(); document.getElementById('file-upload-area').classList.add('drag-over'); }
function handleDragLeave(e) { document.getElementById('file-upload-area').classList.remove('drag-over'); }
function handleDrop(e) {
  e.preventDefault();
  document.getElementById('file-upload-area').classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) applyFileSelection(file);
}
function handleFileSelect(e) { const file = e.target.files[0]; if (file) applyFileSelection(file); }

function applyFileSelection(file) {
  if (!file.type.startsWith('image/')) { showAlert('submit-alert', 'Please select a valid image file.'); return; }
  if (file.size > 5 * 1024 * 1024) { showAlert('submit-alert', 'Image must be smaller than 5 MB.'); return; }
  _selectedFile = file;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('image-preview').src = ev.target.result;
    document.getElementById('image-preview-wrap').classList.add('visible');
    document.getElementById('upload-placeholder').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function removeSelectedFile() {
  _selectedFile = null;
  document.getElementById('sub-image').value = '';
  document.getElementById('image-preview').src = '';
  document.getElementById('image-preview-wrap').classList.remove('visible');
  document.getElementById('upload-placeholder').style.display = '';
}

async function handleSubmitComplaint() {
  const title = document.getElementById('sub-title').value.trim();
  const description = document.getElementById('sub-desc').value.trim();
  const category = document.getElementById('sub-category').value;
  const location = document.getElementById('sub-location').value.trim();
  hideAlert('submit-alert');
  if (!title) { showAlert('submit-alert', 'Title is required.'); return; }
  if (description.length < 20) { showAlert('submit-alert', 'Description must be at least 20 characters.'); return; }

  const btn = document.getElementById('submit-complaint-btn');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Submitting...';
  try {
    if (_selectedFile) {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('location', location);
      formData.append('file', _selectedFile);
      await apiCallMultipart('POST', '/api/complaints/submit-with-file', formData);
    } else {
      await apiCall('POST', '/api/complaints/submit', { title, description, category, location });
    }
    showAlert('submit-alert', '✅ Complaint submitted! It has been routed to the concerned department.', 'success');
    document.getElementById('sub-title').value = '';
    document.getElementById('sub-desc').value = '';
    document.getElementById('sub-location').value = '';
    removeSelectedFile();
  } catch (e) {
    showAlert('submit-alert', e.message);
  } finally {
    btn.disabled = false; btn.innerHTML = 'Submit Complaint';
  }
}

// ==================== PROFILE ====================
async function loadProfile() {
  setBreadcrumb('My Profile');
  setLoading();
  try {
    const u = await apiCall('GET', '/api/users/me');
    if (!u) return;
    const initials = (u.name || u.email || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    setMainContent(`
      <div class="section-header"><h2 class="section-title">My Profile</h2></div>
      <div class="card profile-card">
        <div class="profile-avatar">${initials}</div>
        <div class="profile-field"><div class="field-label">Name</div><div class="field-val">${escHtml(u.name || '—')}</div></div>
        <div class="profile-field"><div class="field-label">Email</div><div class="field-val">${escHtml(u.email)}</div></div>
        <div class="profile-field"><div class="field-label">Role</div><div class="field-val">${roleBadge(u.role)}</div></div>
        <div class="profile-field"><div class="field-label">ID</div><div class="field-val" style="color:var(--text-sm);font-size:13px;">#${u.id}</div></div>
        <div class="alert alert-info" style="display:block;margin-top:16px;">
          ℹ️ To update your profile details, please contact an administrator.
        </div>
      </div>`);
  } catch (e) {
    setMainContent(`<div class="card"><div class="alert alert-error" style="display:block;">${e.message}</div></div>`);
  }
}

// ==================== ADMIN: OVERVIEW ====================
async function loadAdminOverview() {
  setBreadcrumb('Overview');
  setLoading();
  try {
    const data = await apiCall('GET', '/api/complaints/all?page=0&size=200');
    if (!data) return;
    const all = data.content || [];
    const total = data.totalElements || all.length;
    const pending = all.filter(c => c.status === 'PENDING').length;
    const inprog = all.filter(c => c.status === 'IN_PROGRESS').length;
    const resolved = all.filter(c => c.status === 'RESOLVED').length;
    const recentRows = all.slice(0, 5).map(c => `
      <tr>
        <td style="font-size:12px;color:var(--text-sm);">#${c.id}</td>
        <td><strong>${escHtml(c.title)}</strong></td>
        <td style="font-size:13px;">${escHtml(c.userEmail || '—')}</td>
        <td>${statusBadge(c.status)}</td>
        <td style="font-size:13px;">${escHtml(c.department || 'Unassigned')}</td>
        <td style="font-size:12px;color:var(--text-sm);">${formatDate(c.createdAt)}</td>
      </tr>`).join('');
    setMainContent(`
      <div class="section-header">
        <div><h2 class="section-title">Dashboard Overview</h2><div class="section-subtitle">System-wide complaint statistics</div></div>
      </div>
      <div class="stats-grid">
        <div class="stat-card total"><div class="stat-icon">📊</div><div class="stat-num" id="cnt-total">0</div><div class="stat-label">Total Complaints</div></div>
        <div class="stat-card pending"><div class="stat-icon">⏳</div><div class="stat-num" id="cnt-pending">0</div><div class="stat-label">Pending</div></div>
        <div class="stat-card inprogress"><div class="stat-icon">🔄</div><div class="stat-num" id="cnt-inprogress">0</div><div class="stat-label">In Progress</div></div>
        <div class="stat-card resolved"><div class="stat-icon">✅</div><div class="stat-num" id="cnt-resolved">0</div><div class="stat-label">Resolved</div></div>
      </div>
      <div class="section-header" style="margin-top:8px;"><h3 style="font-size:1.15rem;color:var(--navy);">Recent Complaints</h3></div>
      <div class="table-container">
        <table>
          <thead><tr><th>ID</th><th>Title</th><th>User</th><th>Status</th><th>Department</th><th>Created</th></tr></thead>
          <tbody>${recentRows || '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-sm);">No complaints yet</td></tr>'}</tbody>
        </table>
      </div>`);
    setTimeout(() => {
      animateCount(document.getElementById('cnt-total'), total);
      animateCount(document.getElementById('cnt-pending'), pending);
      animateCount(document.getElementById('cnt-inprogress'), inprog);
      animateCount(document.getElementById('cnt-resolved'), resolved);
    }, 50);
  } catch (e) {
    setMainContent(`<div class="card"><div class="alert alert-error" style="display:block;">${e.message}</div></div>`);
  }
}

// ==================== ADMIN: ALL COMPLAINTS ====================
let adminPage = 0, adminStatusFilter = 'ALL', adminEmailFilter = '';
let allDepts = [];

async function loadAllComplaints() {
  setBreadcrumb('All Complaints');
  adminPage = 0; adminStatusFilter = 'ALL'; adminEmailFilter = '';
  try { allDepts = await apiCall('GET', '/api/departments') || []; } catch { allDepts = []; }
  await fetchAllComplaints();
}

async function fetchAllComplaints() {
  const body = document.getElementById('main-body');
  body.innerHTML = `
    <div class="section-header"><h2 class="section-title">All Complaints</h2></div>
    <div id="admin-complaints-alert" class="page-alert"></div>
    <div class="filter-bar">
      <select id="status-filter" onchange="applyAdminFilter()">
        <option value="ALL">All Statuses</option>
        <option value="PENDING">Pending</option>
        <option value="IN_PROGRESS">In Progress</option>
        <option value="RESOLVED">Resolved</option>
      </select>
      <input type="text" id="email-filter" placeholder="Search by user email..." onkeydown="if(event.key==='Enter')applyAdminFilter()"/>
      <button class="btn btn-navy btn-sm" onclick="applyAdminFilter()">🔍 Search</button>
      <button class="btn btn-outline btn-sm" onclick="clearAdminFilter()">Clear</button>
    </div>
    <div id="admin-table-area"></div>`;
  if (adminStatusFilter !== 'ALL') document.getElementById('status-filter').value = adminStatusFilter;
  if (adminEmailFilter) document.getElementById('email-filter').value = adminEmailFilter;
  await renderAdminTable();
}

async function renderAdminTable() {
  const area = document.getElementById('admin-table-area');
  area.innerHTML = `<div class="complaints-grid">${Array(3).fill('<div class="skeleton skeleton-card"></div>').join('')}</div>`;
  try {
    const endpoint = adminEmailFilter
      ? `/api/complaints/by-user?email=${encodeURIComponent(adminEmailFilter)}&page=${adminPage}&size=10`
      : `/api/complaints/all?page=${adminPage}&size=10`;
    const data = await apiCall('GET', endpoint);
    if (!data) return;
    let items = data.content || [];
    if (adminStatusFilter !== 'ALL') items = items.filter(c => c.status === adminStatusFilter);
    if (!items.length) {
      area.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><h3>No complaints found</h3><p>Try adjusting your filters.</p></div>`;
      return;
    }
    const rows = items.map(c => {
      const imgSrc = resolveImageUrl(c.imageUrl);
      const workImgSrc = resolveImageUrl(c.workDoneImageUrl);
      return `<tr>
        <td style="font-size:12px;color:var(--text-sm);">#${c.id}</td>
        <td>
          <strong>${escHtml(c.title)}</strong>
          ${imgSrc ? `<br><span style="font-size:11px;color:var(--blue);cursor:pointer;" onclick="openLightbox('${escHtml(imgSrc)}')">🖼 Complaint img</span>` : ''}
          ${workImgSrc ? `<br><span style="font-size:11px;color:var(--green);cursor:pointer;" onclick="openLightbox('${escHtml(workImgSrc)}')">✅ Work done img</span>` : ''}
        </td>
        <td style="font-size:13px;">${escHtml(c.userEmail || '—')}</td>
        <td><span class="badge badge-category">${escHtml(c.category || '—')}</span></td>
        <td style="font-size:13px;">${escHtml(c.location || '—')}</td>
        <td style="font-size:13px;">${escHtml(c.department || 'Unassigned')}</td>
        <td>${statusBadge(c.status)}</td>
        <td style="font-size:12px;color:var(--text-sm);">${formatDate(c.createdAt)}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-blue" onclick="openAssignDeptModal(${c.id})">🏢 Dept</button>
            <button class="btn btn-sm btn-amber" onclick="openUpdateStatusModal(${c.id}, '${c.status}')">🔄 Status</button>
          </div>
        </td>
      </tr>`;
    }).join('');
    const paginationInfo = `Page ${data.number + 1} of ${data.totalPages} (${data.totalElements} total)`;
    area.innerHTML = `
      <div class="table-container" style="margin-bottom:16px;">
        <table>
          <thead><tr><th>ID</th><th>Title</th><th>User</th><th>Category</th><th>Location</th><th>Department</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="pagination">
        <button class="btn btn-outline" onclick="changeAdminPage(-1)" ${data.first ? 'disabled' : ''}>← Prev</button>
        <span class="page-info">${paginationInfo}</span>
        <button class="btn btn-outline" onclick="changeAdminPage(1)" ${data.last ? 'disabled' : ''}>Next →</button>
      </div>`;
  } catch (e) {
    area.innerHTML = `<div class="alert alert-error" style="display:block;">${e.message}</div>`;
  }
}

function applyAdminFilter() {
  adminStatusFilter = document.getElementById('status-filter').value;
  adminEmailFilter = document.getElementById('email-filter').value.trim();
  adminPage = 0; renderAdminTable();
}
function clearAdminFilter() {
  adminStatusFilter = 'ALL'; adminEmailFilter = ''; adminPage = 0;
  document.getElementById('status-filter').value = 'ALL';
  document.getElementById('email-filter').value = '';
  renderAdminTable();
}
function changeAdminPage(dir) { adminPage += dir; renderAdminTable(); }

function openAssignDeptModal(complaintId) {
  const opts = allDepts.map(d => `<option value="${d.id}">${escHtml(d.name)}</option>`).join('');
  openModal('Assign Department', `
    <div class="form-group">
      <label>Select Department</label>
      <select id="dept-sel">${opts || '<option>No departments available</option>'}</select>
    </div>
    <div id="assign-dept-alert" class="alert"></div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-navy" onclick="handleAssignDept(${complaintId})">Assign</button>
    </div>`);
}

async function handleAssignDept(complaintId) {
  const deptId = document.getElementById('dept-sel').value;
  try {
    await apiCall('PUT', `/api/complaints/${complaintId}/assign-department?departmentId=${deptId}`);
    closeModal();
    showPageAlert('admin-complaints-alert', 'Department assigned!', 'success');
    renderAdminTable();
  } catch (e) { showAlert('assign-dept-alert', e.message); }
}

function openUpdateStatusModal(complaintId, currentStatus) {
  openModal('Update Status', `
    <div class="form-group">
      <label>New Status</label>
      <select id="status-sel">
        <option value="PENDING" ${currentStatus==='PENDING'?'selected':''}>Pending</option>
        <option value="IN_PROGRESS" ${currentStatus==='IN_PROGRESS'?'selected':''}>In Progress</option>
        <option value="RESOLVED" ${currentStatus==='RESOLVED'?'selected':''}>Resolved</option>
      </select>
    </div>
    <div id="status-alert" class="alert"></div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-navy" onclick="handleUpdateStatus(${complaintId})">Update</button>
    </div>`);
}

async function handleUpdateStatus(complaintId) {
  const status = document.getElementById('status-sel').value;
  try {
    await apiCall('PUT', `/api/complaints/${complaintId}/status?status=${status}`);
    closeModal();
    showPageAlert('admin-complaints-alert', 'Status updated!', 'success');
    renderAdminTable();
  } catch (e) { showAlert('status-alert', e.message); }
}

// ==================== ADMIN: DEPARTMENTS ====================
async function loadDepartments() {
  setBreadcrumb('Departments');
  setLoading();
  try {
    const [depts, officers] = await Promise.all([
      apiCall('GET', '/api/departments'),
      apiCall('GET', '/api/users/by-role?role=OFFICER').catch(() => [])
    ]);
    allDepts = depts || [];
    renderDepartments(allDepts, officers || []);
  } catch (e) {
    setMainContent(`<div class="card"><div class="alert alert-error" style="display:block;">${e.message}</div></div>`);
  }
}

function renderDepartments(depts, officers) {
  const cards = depts.length ? depts.map(d => {
    const officerOpts = officers.map(o =>
      `<option value="${o.id}" ${d.assignedOfficerId === o.id ? 'selected' : ''}>${escHtml(o.name)} (${escHtml(o.email)})</option>`
    ).join('');
    const assignedLabel = d.assignedOfficerName
      ? `<span class="badge badge-officer" style="margin-top:6px;">👮 ${escHtml(d.assignedOfficerName)}</span>`
      : `<span style="font-size:12px;color:var(--muted);">No officer assigned</span>`;
    return `
    <div class="dept-card">
      <h3>${escHtml(d.name)}</h3>
      <p>${escHtml(d.description || 'No description')}</p>
      <div class="dept-id" style="margin-bottom:8px;">ID: #${d.id}</div>
      <div style="margin-bottom:6px;">${assignedLabel}</div>
      ${officers.length ? `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
        <select id="officer-sel-${d.id}" style="padding:5px 9px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;flex:1;min-width:140px;">
          <option value="">— Select officer —</option>
          ${officerOpts}
        </select>
        <button class="btn btn-sm btn-navy" onclick="handleAssignOfficer(${d.id})">👮 Assign</button>
      </div>` : `<div style="font-size:12px;color:var(--muted);">Add officers first to assign them.</div>`}
    </div>`;
  }).join('') :
    `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">🏢</div><h3>No departments yet</h3><p>Add a department to get started.</p></div>`;

  setMainContent(`
    <div class="section-header">
      <h2 class="section-title">Departments</h2>
      <button class="btn btn-navy" onclick="toggleAddDeptForm()">➕ Add Department</button>
    </div>
    <div id="dept-alert" class="page-alert"></div>
    <div class="add-dept-form" id="add-dept-form">
      <h4 style="font-size:15px;color:var(--navy);margin-bottom:14px;">New Department</h4>
      <div class="fg-row">
        <div class="form-group"><label>Name *</label><input type="text" id="dept-name" placeholder="Department name"/></div>
        <div class="form-group"><label>Description</label><input type="text" id="dept-desc" placeholder="Brief description"/></div>
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn btn-navy" onclick="handleAddDept()">Save Department</button>
        <button class="btn btn-outline" onclick="toggleAddDeptForm()">Cancel</button>
      </div>
    </div>
    <div class="dept-grid">${cards}</div>`);
}

function toggleAddDeptForm() { document.getElementById('add-dept-form').classList.toggle('open'); }

async function handleAddDept() {
  const name = document.getElementById('dept-name').value.trim();
  const description = document.getElementById('dept-desc').value.trim();
  if (!name) { showPageAlert('dept-alert', 'Department name is required.', 'error'); return; }
  try {
    await apiCall('POST', '/api/departments', { name, description });
    showPageAlert('dept-alert', 'Department created!', 'success');
    loadDepartments();
  } catch (e) { showPageAlert('dept-alert', e.message, 'error'); }
}

async function handleAssignOfficer(deptId) {
  const sel = document.getElementById(`officer-sel-${deptId}`);
  const officerId = sel ? sel.value : '';
  if (!officerId) { showPageAlert('dept-alert', 'Please select an officer.', 'error'); return; }
  try {
    await apiCall('PUT', `/api/departments/${deptId}/assign-officer?officerId=${officerId}`);
    showPageAlert('dept-alert', 'Officer assigned to department!', 'success');
    loadDepartments();
  } catch (e) { showPageAlert('dept-alert', e.message, 'error'); }
}

// ==================== ADMIN: USERS ====================
async function loadUsers() {
  setBreadcrumb('Users');
  setLoading();
  try {
    const users = await apiCall('GET', '/api/users');
    if (!users) return;
    renderUsers(users);
  } catch (e) {
    setMainContent(`<div class="card"><div class="alert alert-error" style="display:block;">${e.message}</div></div>`);
  }
}

function renderUsers(users) {
  const rows = users.map(u => `
    <tr>
      <td style="font-size:12px;color:var(--text-sm);">#${u.id}</td>
      <td><strong>${escHtml(u.name || '—')}</strong></td>
      <td style="font-size:13px;">${escHtml(u.email)}</td>
      <td>${roleBadge(u.role)}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <select id="role-sel-${u.id}" style="padding:5px 9px;border:1.5px solid var(--border);border-radius:6px;font-size:12px;">
            <option value="CITIZEN" ${u.role==='CITIZEN'?'selected':''}>Citizen</option>
            <option value="OFFICER" ${u.role==='OFFICER'?'selected':''}>Officer</option>
            <option value="ADMIN" ${u.role==='ADMIN'?'selected':''}>Admin</option>
          </select>
          <button class="btn btn-sm btn-blue" onclick="handleChangeRole(${u.id})">✔ Change Role</button>
          <button class="btn btn-sm btn-danger" onclick="handleDeleteUser(${u.id}, '${escHtml(u.email)}')">🗑 Delete</button>
        </div>
      </td>
    </tr>`).join('');

  setMainContent(`
    <div class="section-header">
      <h2 class="section-title">All Users</h2>
      <button class="btn btn-navy" onclick="toggleAddUserForm()">➕ Add User</button>
    </div>
    <div id="users-alert" class="page-alert"></div>

    <!-- ADD USER FORM -->
    <div class="add-dept-form" id="add-user-form">
      <h4 style="font-size:15px;color:var(--navy);margin-bottom:14px;">Create New User</h4>
      <div class="fg-row" style="flex-wrap:wrap;">
        <div class="form-group"><label>Full Name *</label><input type="text" id="new-user-name" placeholder="Full name"/></div>
        <div class="form-group"><label>Email *</label><input type="email" id="new-user-email" placeholder="email@example.com"/></div>
        <div class="form-group"><label>Password * <span style="font-weight:400;text-transform:none;letter-spacing:0">(min 6)</span></label><input type="password" id="new-user-password" placeholder="Password"/></div>
        <div class="form-group"><label>Role *</label>
          <select id="new-user-role">
            <option value="CITIZEN">Citizen</option>
            <option value="OFFICER">Officer</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button class="btn btn-navy" onclick="handleCreateUser()">Create User</button>
        <button class="btn btn-outline" onclick="toggleAddUserForm()">Cancel</button>
      </div>
    </div>

    <div class="table-container">
      <table>
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-sm);">No users found</td></tr>'}</tbody>
      </table>
    </div>`);
}

function toggleAddUserForm() { document.getElementById('add-user-form').classList.toggle('open'); }

async function handleCreateUser() {
  const name = document.getElementById('new-user-name').value.trim();
  const email = document.getElementById('new-user-email').value.trim();
  const password = document.getElementById('new-user-password').value;
  const role = document.getElementById('new-user-role').value;
  if (!name || !email || !password) { showPageAlert('users-alert', 'Please fill in all fields.', 'error'); return; }
  if (password.length < 6) { showPageAlert('users-alert', 'Password must be at least 6 characters.', 'error'); return; }
  try {
    await apiCall('POST', '/api/users/create', { name, email, password, role });
    showPageAlert('users-alert', `${role} user created successfully!`, 'success');
    loadUsers();
  } catch (e) { showPageAlert('users-alert', e.message, 'error'); }
}

async function handleChangeRole(userId) {
  const selEl = document.getElementById(`role-sel-${userId}`);
  if (!selEl) return;
  const role = selEl.value;
  try {
    await apiCall('PUT', `/api/users/${userId}/role?role=${role}`);
    showPageAlert('users-alert', 'Role updated successfully!', 'success');
    loadUsers();
  } catch (e) { showPageAlert('users-alert', e.message, 'error'); }
}

async function handleDeleteUser(userId, email) {
  if (!confirm(`Delete user "${email}"? This cannot be undone.`)) return;
  try {
    await apiCall('DELETE', `/api/users/${userId}`);
    showPageAlert('users-alert', 'User deleted.', 'success');
    loadUsers();
  } catch (e) { showPageAlert('users-alert', e.message, 'error'); }
}
