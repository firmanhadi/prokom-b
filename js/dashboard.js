/* =============================================
   dashboard.js — User dashboard logic
   ============================================= */

let currentUser = null;
let selectedRoomId = null;

window.addEventListener('DOMContentLoaded', () => {
  currentUser = requireAuth('user');
  if (!currentUser) return;

  // Set user info
  document.getElementById('user-display-name').textContent = currentUser.name;
  document.getElementById('user-avatar').textContent = currentUser.name.charAt(0).toUpperCase();

  // Populate form elements
  populateRoomSelect();
  populateTimeSelects('book-start', 'book-end');

  // Set min date to today
  document.getElementById('book-date').min = getTodayStr();
  document.getElementById('book-date').value = getTodayStr();
  document.getElementById('schedule-date').value = getTodayStr();

  renderRooms();
  renderSchedule();
});

// ───── TAB NAVIGATION ─────
function showTab(tab) {
  const tabs = ['rooms', 'booking', 'history', 'schedule'];
  const titles = {
    rooms: 'Daftar Ruangan', booking: 'Buat Booking',
    history: 'Riwayat Booking', schedule: 'Jadwal Ruangan'
  };
  const navItems = ['rooms', 'booking', 'history', 'schedule'];

  tabs.forEach(t => {
    document.getElementById(`tab-${t}`).style.display = t === tab ? 'block' : 'none';
  });

  document.querySelectorAll('.nav-item').forEach((item, i) => {
    item.classList.toggle('active', navItems[i] === tab);
  });

  document.getElementById('page-title').textContent = titles[tab];

  if (tab === 'history') renderHistory();
  if (tab === 'schedule') renderSchedule();
  if (tab === 'rooms') renderRooms();
}

// ───── ROOMS ─────
function renderRooms() {
  const query = (document.getElementById('room-search')?.value || '').toLowerCase();
  const capFilter = parseInt(document.getElementById('room-capacity-filter')?.value) || 0;

  const rooms = getRooms().filter(r => {
    const matchSearch = r.name.toLowerCase().includes(query) ||
      r.location.toLowerCase().includes(query);
    const matchCap = !capFilter || r.capacity <= capFilter;
    return matchSearch && matchCap;
  });

  const grid = document.getElementById('rooms-grid');
  if (!rooms.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <i class="fa-solid fa-building-circle-xmark"></i>
      <p>Tidak ada ruangan yang sesuai filter</p>
    </div>`;
    return;
  }

  grid.innerHTML = rooms.map(r => `
    <div class="room-card" onclick="openRoomDetail('${r.id}')">
      <div class="room-card-img">
        <i class="fa-solid ${r.icon || 'fa-door-open'}"></i>
      </div>
      <div class="room-card-body">
        <div class="room-card-title">${r.name}</div>
        <div class="room-meta">
          <div class="room-meta-item"><i class="fa-solid fa-location-dot"></i> ${r.location}</div>
          <div class="room-meta-item"><i class="fa-solid fa-users"></i> ${r.capacity} orang</div>
        </div>
        <div class="room-facilities">
          ${(r.facilities || []).slice(0, 4).map(f => `<span class="badge badge-blue">${f}</span>`).join('')}
          ${r.facilities?.length > 4 ? `<span class="badge badge-gray">+${r.facilities.length - 4}</span>` : ''}
        </div>
        <button class="btn btn-primary btn-sm" style="width:100%">
          <i class="fa-solid fa-calendar-plus"></i> Pesan
        </button>
      </div>
    </div>
  `).join('');
}

function openRoomDetail(roomId) {
  const room = getRooms().find(r => r.id === roomId);
  if (!room) return;

  document.getElementById('modal-room-name').textContent = room.name;
  document.getElementById('modal-room-body').innerHTML = `
    <div style="margin-bottom:16px">
      <div style="height:100px;background:linear-gradient(135deg,#2563eb,#0ea5e9);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:2.5rem;color:rgba(255,255,255,0.8);margin-bottom:16px">
        <i class="fa-solid ${room.icon || 'fa-door-open'}"></i>
      </div>
      <p style="color:var(--text-muted);margin-bottom:12px">${room.description}</p>
      <div style="display:flex;gap:16px;margin-bottom:14px">
        <div><i class="fa-solid fa-location-dot" style="color:var(--primary)"></i> <strong>${room.location}</strong></div>
        <div><i class="fa-solid fa-users" style="color:var(--primary)"></i> <strong>${room.capacity} orang</strong></div>
      </div>
      <div style="font-size:0.85rem;font-weight:700;margin-bottom:8px">Fasilitas:</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${(room.facilities || []).map(f => `<span class="badge badge-blue">${f}</span>`).join('')}
      </div>
    </div>
  `;

  document.getElementById('modal-book-btn').onclick = () => {
    closeModal('room-modal');
    selectedRoomId = roomId;
    showTab('booking');
    document.getElementById('book-room').value = roomId;
  };

  openModal('room-modal');
}

// ───── BOOKING FORM ─────
function populateRoomSelect() {
  const select = document.getElementById('book-room');
  const rooms = getRooms();
  select.innerHTML = '<option value="">-- Pilih Ruangan --</option>' +
    rooms.map(r => `<option value="${r.id}">${r.name} (Kap. ${r.capacity})</option>`).join('');
}

function submitBooking() {
  const roomId = document.getElementById('book-room').value;
  const purpose = document.getElementById('book-purpose').value.trim();
  const date = document.getElementById('book-date').value;
  const attendees = parseInt(document.getElementById('book-attendees').value);
  const startTime = document.getElementById('book-start').value;
  const endTime = document.getElementById('book-end').value;
  const notes = document.getElementById('book-notes').value.trim();

  const alertEl = document.getElementById('booking-alert');
  const successEl = document.getElementById('booking-success');

  function showErr(msg) {
    alertEl.textContent = msg;
    alertEl.className = 'alert alert-danger show';
    successEl.className = 'alert alert-success';
  }

  alertEl.className = 'alert alert-danger';
  successEl.className = 'alert alert-success';

  if (!roomId) { showErr('Harap pilih ruangan.'); return; }
  if (!purpose) { showErr('Harap isi keperluan peminjaman.'); return; }
  if (!date) { showErr('Harap pilih tanggal.'); return; }
  if (!attendees || attendees < 1) { showErr('Harap isi jumlah peserta.'); return; }
  if (!startTime) { showErr('Harap pilih jam mulai.'); return; }
  if (!endTime) { showErr('Harap pilih jam selesai.'); return; }
  if (startTime >= endTime) { showErr('Jam selesai harus lebih besar dari jam mulai.'); return; }
  if (date < getTodayStr()) { showErr('Tidak dapat memesan untuk tanggal yang sudah lewat.'); return; }

  const room = getRooms().find(r => r.id === roomId);
  if (attendees > room.capacity) {
    showErr(`Jumlah peserta melebihi kapasitas ruangan (maks. ${room.capacity} orang).`);
    return;
  }

  if (isSlotConflict(roomId, date, startTime, endTime)) {
    showErr('Jadwal bentrok! Ruangan sudah dipesan pada waktu tersebut. Silakan pilih waktu lain.');
    return;
  }

  const bookings = getBookings();
  const newBooking = {
    id: generateId(),
    roomId,
    roomName: room.name,
    userId: currentUser.id,
    userName: currentUser.name,
    userEmail: currentUser.email,
    date,
    startTime,
    endTime,
    purpose,
    attendees,
    notes,
    status: 'pending',
    adminNote: '',
    createdAt: new Date().toISOString()
  };

  bookings.push(newBooking);
  saveBookings(bookings);

  // Send email notification
  sendEmailNotification(currentUser.email, currentUser.name,
    'Booking Diterima - Menunggu Konfirmasi', newBooking);

  successEl.textContent = `Peminjaman berhasil diajukan! Silakan tunggu konfirmasi dari admin.`;
  successEl.className = 'alert alert-success show';

  // Reset form
  ['book-room', 'book-purpose', 'book-attendees', 'book-start', 'book-end', 'book-notes']
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  document.getElementById('book-date').value = getTodayStr();

  showToast('Booking berhasil diajukan!', 'success');
}

// ───── HISTORY ─────
function renderHistory() {
  const filter = document.getElementById('history-filter')?.value || '';
  let bookings = getUserBookings(currentUser.id);
  if (filter) bookings = bookings.filter(b => b.status === filter);
  bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const tbody = document.getElementById('history-tbody');
  const emptyEl = document.getElementById('history-empty');

  if (!bookings.length) {
    tbody.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><strong>${b.roomName}</strong></td>
      <td>${b.purpose}</td>
      <td>${formatDate(b.date)}</td>
      <td>${b.startTime} – ${b.endTime}</td>
      <td><span class="${statusClass(b.status)}">
        <i class="fa-solid ${b.status === 'approved' ? 'fa-check' : b.status === 'rejected' ? 'fa-xmark' : 'fa-clock'}"></i>
        ${statusLabel(b.status)}
      </span></td>
      <td style="font-size:0.8rem;color:var(--text-muted)">${b.adminNote || '-'}</td>
      <td>
        ${b.status === 'pending'
          ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.id}')">
              <i class="fa-solid fa-ban"></i> Batal
            </button>`
          : '-'
        }
      </td>
    </tr>
  `).join('');
}

function cancelBooking(bookingId) {
  if (!confirm('Yakin ingin membatalkan booking ini?')) return;
  const bookings = getBookings();
  const idx = bookings.findIndex(b => b.id === bookingId);
  if (idx === -1) return;
  bookings[idx].status = 'rejected';
  bookings[idx].adminNote = 'Dibatalkan oleh pengguna';
  saveBookings(bookings);
  renderHistory();
  showToast('Booking dibatalkan.', 'warning');
}

// ───── SCHEDULE ─────
function renderSchedule() {
  const date = document.getElementById('schedule-date')?.value || getTodayStr();
  const rooms = getRooms();
  const bookings = getBookings().filter(b => b.date === date && b.status !== 'rejected');
  const hours = Array.from({ length: 15 }, (_, i) => i + 7); // 07:00–21:00

  const container = document.getElementById('schedule-container');
  if (!container) return;

  let html = `
    <div class="schedule-header">
      ${hours.map(h => `<div class="schedule-hour">${String(h).padStart(2,'0')}:00</div>`).join('')}
    </div>
  `;

  rooms.forEach(room => {
    const roomBookings = bookings.filter(b => b.roomId === room.id);
    html += `<div class="schedule-row">
      <div class="schedule-room-name">${room.name.split(' ').slice(0, 2).join(' ')}</div>
      ${hours.map(h => {
        const slot = String(h).padStart(2, '0') + ':00';
        const nextSlot = String(h + 1).padStart(2, '0') + ':00';
        const booking = roomBookings.find(b => b.startTime <= slot && b.endTime > slot);
        const cls = booking ? (booking.status === 'approved' ? 'approved' : 'booked') : '';
        const title = booking ? `${booking.purpose} (${booking.userName})` : 'Tersedia';
        return `<div class="schedule-slot ${cls}" title="${title}"></div>`;
      }).join('')}
    </div>`;
  });

  container.innerHTML = html;
}
