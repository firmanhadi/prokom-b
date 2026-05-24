/* =============================================
   app.js — Data layer & shared utilities
   ============================================= */

// ───── STORAGE HELPERS ─────
const DB = {
  get(key, fallback = []) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

// ───── SEED DEFAULT DATA ─────
function seedData() {
  // Reset seed jika akun mahasiswa belum ada (migrasi data lama)
  const existingUsers = DB.get('users', []);
  if (!existingUsers.find(u => u.id === 'u2')) {
    localStorage.removeItem('seeded');
  }

  if (!DB.get('seeded', false)) {
    // Default admin
    DB.set('users', [
      {
        id: 'u1',
        name: 'Administrator',
        email: 'admin@booking.id',
        username: 'admin',
        password: 'admin123',
        role: 'admin',
        createdAt: new Date().toISOString()
      },
      {
        id: 'u2',
        name: 'Budi Santoso',
        email: 'budi@mahasiswa.undip.ac.id',
        username: 'mahasiswa',
        password: 'mahasiswa123',
        role: 'user',
        createdAt: new Date().toISOString()
      }
    ]);

    // Default rooms
    DB.set('rooms', [
      {
        id: 'r1', name: 'Ruang Rapat A', location: 'Gedung A Lt. 2',
        capacity: 20, description: 'Ruang rapat kecil yang nyaman untuk diskusi tim.',
        facilities: ['AC', 'Proyektor', 'Whiteboard', 'TV'], icon: 'fa-users'
      },
      {
        id: 'r2', name: 'Aula Utama', location: 'Gedung B Lt. 1',
        capacity: 200, description: 'Aula besar untuk seminar, wisuda, dan acara skala besar.',
        facilities: ['AC', 'Sound System', 'Panggung', 'LCD'], icon: 'fa-building'
      },
      {
        id: 'r3', name: 'Ruang Kelas 101', location: 'Gedung C Lt. 1',
        capacity: 40, description: 'Ruang kelas standar dilengkapi fasilitas lengkap.',
        facilities: ['AC', 'Proyektor', 'Papan Tulis'], icon: 'fa-chalkboard-teacher'
      },
      {
        id: 'r4', name: 'Lab Komputer', location: 'Gedung D Lt. 3',
        capacity: 30, description: 'Laboratorium komputer dengan 30 unit PC.',
        facilities: ['AC', 'Komputer x30', 'Internet', 'Proyektor'], icon: 'fa-desktop'
      },
      {
        id: 'r5', name: 'Ruang Seminar', location: 'Gedung A Lt. 3',
        capacity: 80, description: 'Ruang seminar dengan layout teater untuk presentasi.',
        facilities: ['AC', 'LCD', 'Sound System', 'Mic'], icon: 'fa-microphone'
      }
    ]);

    DB.set('bookings', []);
    DB.set('seeded', true);
  }
}

// ───── AUTH ─────
function getSession() {
  return DB.get('session', null);
}

function setSession(user) {
  DB.set('session', user);
}

function clearSession() {
  localStorage.removeItem('session');
}

function requireAuth(role) {
  const session = getSession();
  if (!session) { window.location.href = 'index.html'; return null; }
  if (role && session.role !== role) {
    window.location.href = session.role === 'admin' ? 'admin.html' : 'dashboard.html';
    return null;
  }
  return session;
}

function doLogout() {
  clearSession();
  window.location.href = 'index.html';
}

// ───── ROOMS ─────
function getRooms() { return DB.get('rooms', []); }
function saveRooms(rooms) { DB.set('rooms', rooms); }

// ───── BOOKINGS ─────
function getBookings() { return DB.get('bookings', []); }
function saveBookings(bookings) { DB.set('bookings', bookings); }

function getUserBookings(userId) {
  return getBookings().filter(b => b.userId === userId);
}

function isSlotConflict(roomId, date, startTime, endTime, excludeId = null) {
  const bookings = getBookings().filter(b =>
    b.roomId === roomId &&
    b.date === date &&
    b.status !== 'rejected' &&
    b.id !== excludeId
  );

  const toMins = (t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  const newStart = toMins(startTime);
  const newEnd = toMins(endTime);

  return bookings.some(b => {
    const s = toMins(b.startTime);
    const e = toMins(b.endTime);
    return newStart < e && newEnd > s;
  });
}

// ───── USERS ─────
function getUsers() { return DB.get('users', []); }
function saveUsers(users) { DB.set('users', users); }

function getUserById(id) {
  return getUsers().find(u => u.id === id) || null;
}

// ───── EMAIL NOTIFICATION (EmailJS) ─────
// Untuk mengaktifkan notifikasi email:
// 1. Daftar di https://www.emailjs.com/
// 2. Buat Service, Template, dan Public Key
// 3. Isi konfigurasi di bawah
const EMAIL_CONFIG = {
  enabled: false, // Ubah ke true setelah mengisi config
  serviceId: 'YOUR_SERVICE_ID',
  templateId: 'YOUR_TEMPLATE_ID',
  publicKey: 'YOUR_PUBLIC_KEY'
};

function sendEmailNotification(toEmail, toName, subject, bookingDetails) {
  if (!EMAIL_CONFIG.enabled) return;
  if (typeof emailjs === 'undefined') return;

  emailjs.send(EMAIL_CONFIG.serviceId, EMAIL_CONFIG.templateId, {
    to_email: toEmail,
    to_name: toName,
    subject: subject,
    room_name: bookingDetails.roomName,
    booking_date: bookingDetails.date,
    start_time: bookingDetails.startTime,
    end_time: bookingDetails.endTime,
    purpose: bookingDetails.purpose,
    status: bookingDetails.status
  }, EMAIL_CONFIG.publicKey);
}

// ───── TOAST NOTIFICATION ─────
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: 'fa-check-circle', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.success}"></i> ${message}`;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 3500);
}

// ───── MODAL ─────
function openModal(id) {
  document.getElementById(id).classList.add('show');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('show');
}

// ───── UTILS ─────
function generateId() {
  return '_' + Math.random().toString(36).slice(2, 10);
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[parseInt(m) - 1]} ${y}`;
}

function formatTime(t) {
  return t || '-';
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getDisplayDate() {
  const now = new Date();
  return now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function statusLabel(status) {
  const map = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' };
  return map[status] || status;
}

function statusClass(status) {
  return `status-badge status-${status}`;
}

// ───── TIME SLOTS ─────
function getTimeSlots() {
  const slots = [];
  for (let h = 7; h <= 21; h++) {
    slots.push(`${String(h).padStart(2,'0')}:00`);
    if (h < 21) slots.push(`${String(h).padStart(2,'0')}:30`);
  }
  return slots;
}

function populateTimeSelects(startId, endId) {
  const slots = getTimeSlots();
  const startEl = document.getElementById(startId);
  const endEl = document.getElementById(endId);
  if (!startEl || !endEl) return;

  startEl.innerHTML = '<option value="">-- Jam Mulai --</option>';
  endEl.innerHTML = '<option value="">-- Jam Selesai --</option>';

  slots.forEach(t => {
    startEl.innerHTML += `<option value="${t}">${t}</option>`;
    endEl.innerHTML += `<option value="${t}">${t}</option>`;
  });
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ───── INIT ─────
seedData();

// Show current date in topbar
window.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('current-date');
  if (el) el.textContent = getDisplayDate();

  // Show mobile menu button on small screens
  const menuBtn = document.getElementById('menu-btn');
  if (menuBtn && window.innerWidth <= 768) menuBtn.style.display = 'inline-flex';
});
