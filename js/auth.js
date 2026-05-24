/* =============================================
   auth.js — Login & Register logic
   ============================================= */

// Redirect if already logged in
window.addEventListener('DOMContentLoaded', () => {
  const session = getSession();
  if (session) {
    window.location.href = session.role === 'admin' ? 'admin.html' : 'dashboard.html';
  }
});

function switchTab(tab) {
  const isLogin = tab === 'login';
  document.getElementById('login-form').style.display = isLogin ? 'block' : 'none';
  document.getElementById('register-form').style.display = isLogin ? 'none' : 'block';

  document.querySelectorAll('.auth-tab').forEach((btn, i) => {
    btn.classList.toggle('active', (i === 0 && isLogin) || (i === 1 && !isLogin));
  });

  clearAlerts();
}

function clearAlerts() {
  ['login-alert', 'register-alert', 'register-success'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.className = el.className.replace(' show', ''); el.textContent = ''; }
  });
}

function showAlert(id, message, type = 'danger') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type} show`;
}

function doLogin() {
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  if (!username || !password) {
    showAlert('login-alert', 'Harap isi username dan password.');
    return;
  }

  const users = getUsers();
  const user = users.find(u => u.username === username && u.password === password);

  if (!user) {
    showAlert('login-alert', 'Username atau password salah.');
    return;
  }

  setSession({ id: user.id, name: user.name, email: user.email, username: user.username, role: user.role });
  window.location.href = user.role === 'admin' ? 'admin.html' : 'dashboard.html';
}

function doRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;

  if (!name || !email || !username || !password || !confirm) {
    showAlert('register-alert', 'Harap isi semua kolom yang tersedia.');
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAlert('register-alert', 'Format email tidak valid.');
    return;
  }

  if (username.length < 3) {
    showAlert('register-alert', 'Username minimal 3 karakter.');
    return;
  }

  if (password.length < 6) {
    showAlert('register-alert', 'Password minimal 6 karakter.');
    return;
  }

  if (password !== confirm) {
    showAlert('register-alert', 'Konfirmasi password tidak cocok.');
    return;
  }

  const users = getUsers();

  if (users.find(u => u.username === username)) {
    showAlert('register-alert', 'Username sudah digunakan, pilih username lain.');
    return;
  }

  if (users.find(u => u.email === email)) {
    showAlert('register-alert', 'Email sudah terdaftar.');
    return;
  }

  const newUser = {
    id: generateId(),
    name,
    email,
    username,
    password,
    role: 'user',
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  saveUsers(users);

  showAlert('register-success', 'Pendaftaran berhasil! Silakan masuk dengan akun Anda.', 'success');
  showAlert('register-alert', '');

  // Clear fields
  ['reg-name', 'reg-email', 'reg-username', 'reg-password', 'reg-confirm']
    .forEach(id => { document.getElementById(id).value = ''; });

  setTimeout(() => switchTab('login'), 1800);
}

// Enter key support
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  if (loginForm && loginForm.style.display !== 'none') doLogin();
  else if (registerForm && registerForm.style.display !== 'none') doRegister();
});
