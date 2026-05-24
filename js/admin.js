/* =============================================
   admin.js — Admin panel logic
   ============================================= */

let adminUser = null;

window.addEventListener('DOMContentLoaded', () => {
  adminUser = requireAuth('admin');
  if (!adminUser) return;

  document.getElementById('user-display-name').textContent = adminUser.name;
  document.getElementById('user-avatar').textContent = adminUser.name.charAt(0).toUpperCase();

  renderOverview();
  renderAdminRooms();
});

// ───── TAB NAVIGATION ─────
function showTab(tab) {
  const tabs = ['overview', 'bookings', 'rooms', 'users'];
  const titles = {
    overview: 'Ringkasan', bookings: 'Semua Booking',
    rooms: 'Kelola Ruangan', users: 'Pengguna'
  };

  tabs.forEach(t => {
    document.getElementById(`tab-${t}`).style.display = t === tab ? 'block' : 'none';
  });

  document.querySelectorAll('.nav-item').forEach((item, i) => {
    item.classList.toggle('active', tabs[i] === tab);
  });

  document.getElementById('page-title').textContent = titles[tab];

  if (tab === 'bookings') renderBookings();
  if (tab === 'overview') renderOverview();
  if (tab === 'rooms') renderAdminRooms();
  if (tab === 'users') renderUsers();
}

// ───── OVERVIEW ─────
function renderOverview() {
  const bookings = getBookings();
  const rooms = getRooms();
  const users = getUsers().filter(u => u.role === 'user');

  const stats = [
    { label: 'Total Booking', value: bookings.length, icon: 'fa-calendar', color: 'blue' },
    { label: 'Menunggu', value: bookings.filter(b => b.status === 'pending').length, icon: 'fa-clock', color: 'yellow' },
    { label: 'Disetujui', value: bookings.filter(b => b.status === 'approved').length, icon: 'fa-check-circle', color: 'green' },
    { label: 'Total Ruangan', value: rooms.length, icon: 'fa-door-open', color: 'blue' },
    { label: 'Pengguna Terdaftar', value: users.length, icon: 'fa-users', color: 'green' },
    { label: 'Ditolak', value: bookings.filter(b => b.status === 'rejected').length, icon: 'fa-circle-xmark', color: 'red' },
  ];

  document.getElementById('stats-grid').innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="stat-icon ${s.color}"><i class="fa-solid ${s.icon}"></i></div>
      <div>
        <div class="stat-value">${s.value}</div>
        <div class="stat-label">${s.label}</div>
      </div>
    </div>
  `).join('');

  // Recent bookings
  const recent = [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const tbody = document.getElementById('recent-bookings-tbody');
  tbody.innerHTML = recent.length
    ? recent.map(b => `
        <tr>
          <td>${b.userName}</td>
          <td>${b.roomName}</td>
          <td>${formatDate(b.date)}</td>
          <td><span class="${statusClass(b.status)}">${statusLabel(b.status)}</span></td>
        </tr>
      `).join('')
    : `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:20px">Belum ada booking</td></tr>`;

  // Room summary
  const roomsTbody = document.getElementById('rooms-summary-tbody');
  roomsTbody.innerHTML = rooms.map(r => {
    const active = bookings.filter(b => b.roomId === r.id && b.status !== 'rejected').length;
    return `<tr>
      <td>${r.name}</td>
      <td>${r.capacity}</td>
      <td><span class="badge badge-blue">${active}</span></td>
    </tr>`;
  }).join('');
}

// ───── ALL BOOKINGS ─────
function renderBookings() {
  const query = (document.getElementById('booking-search')?.value || '').toLowerCase();
  const statusFilter = document.getElementById('booking-status-filter')?.value || '';
  const dateFilter = document.getElementById('booking-date-filter')?.value || '';

  let bookings = getBookings().filter(b => {
    const matchSearch = b.userName.toLowerCase().includes(query) ||
      b.roomName.toLowerCase().includes(query) ||
      b.purpose.toLowerCase().includes(query);
    const matchStatus = !statusFilter || b.status === statusFilter;
    const matchDate = !dateFilter || b.date === dateFilter;
    return matchSearch && matchStatus && matchDate;
  });

  bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const tbody = document.getElementById('bookings-tbody');
  const emptyEl = document.getElementById('bookings-empty');

  if (!bookings.length) {
    tbody.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td>
        <div style="font-weight:600">${b.userName}</div>
        <div style="font-size:0.78rem;color:var(--text-muted)">${b.userEmail || ''}</div>
      </td>
      <td>${b.roomName}</td>
      <td>${b.purpose}</td>
      <td>${formatDate(b.date)}</td>
      <td>${b.startTime} – ${b.endTime}</td>
      <td><span class="${statusClass(b.status)}">
        <i class="fa-solid ${b.status === 'approved' ? 'fa-check' : b.status === 'rejected' ? 'fa-xmark' : 'fa-clock'}"></i>
        ${statusLabel(b.status)}
      </span></td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="openActionModal('${b.id}')">
          <i class="fa-solid fa-eye"></i> Tinjau
        </button>
      </td>
    </tr>
  `).join('');
}

// ───── ACTION MODAL ─────
function openActionModal(bookingId) {
  const booking = getBookings().find(b => b.id === bookingId);
  if (!booking) return;

  document.getElementById('action-modal-title').textContent = 'Detail Peminjaman';
  document.getElementById('action-modal-body').innerHTML = `
    <table style="width:100%;font-size:0.875rem;border-collapse:collapse">
      <tr><td style="padding:8px 0;color:var(--text-muted);width:40%">Pemohon</td><td><strong>${booking.userName}</strong></td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Email</td><td>${booking.userEmail || '-'}</td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Ruangan</td><td><strong>${booking.roomName}</strong></td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Keperluan</td><td>${booking.purpose}</td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Tanggal</td><td>${formatDate(booking.date)}</td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Waktu</td><td>${booking.startTime} – ${booking.endTime}</td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Peserta</td><td>${booking.attendees || '-'} orang</td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Status</td><td><span class="${statusClass(booking.status)}">${statusLabel(booking.status)}</span></td></tr>
      <tr><td style="padding:8px 0;color:var(--text-muted)">Catatan</td><td>${booking.notes || '-'}</td></tr>
    </table>
    ${booking.status === 'pending' ? `
      <div style="margin-top:16px">
        <label style="font-size:0.85rem;font-weight:600;display:block;margin-bottom:6px">Catatan untuk Pemohon (opsional)</label>
        <input type="text" id="admin-note-input" class="no-icon"
          style="width:100%;padding:8px 12px;border:1.5px solid var(--border);border-radius:8px;font-size:0.875rem;outline:none"
          placeholder="Alasan penolakan, instruksi khusus, dll." />
      </div>
    ` : `
      <div style="margin-top:12px;padding:10px;background:var(--bg);border-radius:8px;font-size:0.85rem">
        <strong>Catatan Admin:</strong> ${booking.adminNote || '-'}
      </div>
    `}
  `;

  const footer = document.getElementById('action-modal-footer');
  if (booking.status === 'pending') {
    footer.innerHTML = `
      <button class="btn btn-secondary" onclick="closeModal('action-modal')">Tutup</button>
      <button class="btn btn-danger" onclick="updateBookingStatus('${booking.id}', 'rejected')">
        <i class="fa-solid fa-xmark"></i> Tolak
      </button>
      <button class="btn btn-success" onclick="updateBookingStatus('${booking.id}', 'approved')">
        <i class="fa-solid fa-check"></i> Setujui
      </button>
    `;
  } else {
    footer.innerHTML = `<button class="btn btn-secondary" onclick="closeModal('action-modal')">Tutup</button>`;
  }

  openModal('action-modal');
}

function updateBookingStatus(bookingId, status) {
  const adminNote = document.getElementById('admin-note-input')?.value.trim() || '';
  const bookings = getBookings();
  const idx = bookings.findIndex(b => b.id === bookingId);
  if (idx === -1) return;

  bookings[idx].status = status;
  bookings[idx].adminNote = adminNote;
  bookings[idx].updatedAt = new Date().toISOString();
  saveBookings(bookings);

  // Send email notification
  const booking = bookings[idx];
  const label = status === 'approved' ? 'Disetujui' : 'Ditolak';
  sendEmailNotification(booking.userEmail, booking.userName,
    `Booking ${label}`, booking);

  closeModal('action-modal');
  renderBookings();
  renderOverview();
  showToast(`Booking berhasil ${label.toLowerCase()}.`, status === 'approved' ? 'success' : 'warning');
}

// ───── ROOMS MANAGEMENT ─────
function renderAdminRooms() {
  const rooms = getRooms();
  document.getElementById('admin-rooms-tbody').innerHTML = rooms.map(r => `
    <tr>
      <td><strong>${r.name}</strong></td>
      <td>${r.location}</td>
      <td>${r.capacity} orang</td>
      <td>${(r.facilities || []).map(f => `<span class="badge badge-blue">${f}</span>`).join(' ')}</td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="openRoomModal('${r.id}')">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="btn btn-danger btn-sm" onclick="deleteRoom('${r.id}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

function openRoomModal(roomId = null) {
  const isEdit = !!roomId;
  document.getElementById('room-form-title').textContent = isEdit ? 'Edit Ruangan' : 'Tambah Ruangan';
  document.getElementById('rf-id').value = roomId || '';

  if (isEdit) {
    const room = getRooms().find(r => r.id === roomId);
    if (!room) return;
    document.getElementById('rf-name').value = room.name;
    document.getElementById('rf-location').value = room.location;
    document.getElementById('rf-capacity').value = room.capacity;
    document.getElementById('rf-desc').value = room.description || '';
    document.getElementById('rf-facilities').value = (room.facilities || []).join(', ');
  } else {
    ['rf-name', 'rf-location', 'rf-capacity', 'rf-desc', 'rf-facilities']
      .forEach(id => { document.getElementById(id).value = ''; });
  }

  openModal('room-form-modal');
}

function saveRoom() {
  const id = document.getElementById('rf-id').value;
  const name = document.getElementById('rf-name').value.trim();
  const location = document.getElementById('rf-location').value.trim();
  const capacity = parseInt(document.getElementById('rf-capacity').value);
  const description = document.getElementById('rf-desc').value.trim();
  const facilitiesStr = document.getElementById('rf-facilities').value.trim();

  if (!name || !location || !capacity) {
    showToast('Harap isi nama, lokasi, dan kapasitas.', 'error');
    return;
  }

  const facilities = facilitiesStr
    ? facilitiesStr.split(',').map(f => f.trim()).filter(Boolean)
    : [];

  const rooms = getRooms();

  if (id) {
    const idx = rooms.findIndex(r => r.id === id);
    if (idx !== -1) {
      rooms[idx] = { ...rooms[idx], name, location, capacity, description, facilities };
    }
  } else {
    rooms.push({ id: generateId(), name, location, capacity, description, facilities, icon: 'fa-door-open' });
  }

  saveRooms(rooms);
  closeModal('room-form-modal');
  renderAdminRooms();
  renderOverview();
  showToast(`Ruangan berhasil ${id ? 'diperbarui' : 'ditambahkan'}.`, 'success');
}

function deleteRoom(roomId) {
  const hasBookings = getBookings().some(b => b.roomId === roomId && b.status !== 'rejected');
  if (hasBookings) {
    showToast('Tidak dapat menghapus ruangan yang masih memiliki booking aktif.', 'error');
    return;
  }
  if (!confirm('Yakin ingin menghapus ruangan ini?')) return;

  saveRooms(getRooms().filter(r => r.id !== roomId));
  renderAdminRooms();
  renderOverview();
  showToast('Ruangan berhasil dihapus.', 'success');
}

// ───── USERS ─────
function renderUsers() {
  const users = getUsers();
  const bookings = getBookings();

  document.getElementById('users-tbody').innerHTML = users.map(u => {
    const total = bookings.filter(b => b.userId === u.id).length;
    return `
      <tr>
        <td><strong>${u.name}</strong></td>
        <td>${u.username}</td>
        <td>${u.email}</td>
        <td>${u.role === 'admin'
          ? '<span class="badge badge-yellow"><i class="fa-solid fa-shield-halved"></i> Admin</span>'
          : '<span class="badge badge-blue"><i class="fa-solid fa-user"></i> Pengguna</span>'
        }</td>
        <td><span class="badge badge-gray">${total}</span></td>
      </tr>
    `;
  }).join('');
}
