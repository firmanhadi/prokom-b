import { useState, useEffect, useCallback } from 'react'

const API = 'http://localhost:3001/api'
const REFRESH_INTERVAL = 3000

function App() {
  const [page, setPage] = useState('admin')
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    fetch(`${API}/departments`)
      .then(r => r.json())
      .then(setDepartments)
      .catch(err => console.error('Failed to load departments:', err))
  }, [])

  if (!departments.length) {
    return <div className="loading">Loading...</div>
  }

  return (
    <div className="app">
      <nav className="top-nav">
        <h1 className="logo">Hospital Queue System</h1>
        <div className="nav-links">
          <button
            className={page === 'admin' ? 'active' : ''}
            onClick={() => setPage('admin')}
          >
            Admin Panel
          </button>
          <button
            className={page === 'display' ? 'active' : ''}
            onClick={() => setPage('display')}
          >
            Display Screen
          </button>
        </div>
      </nav>

      <main className="main-content">
        {page === 'admin' && <AdminPanel departments={departments} api={API} />}
        {page === 'display' && <DisplayScreen departments={departments} api={API} />}
      </main>
    </div>
  )
}

function AdminPanel({ departments, api }) {
  const [selectedDept, setSelectedDept] = useState(departments[0]?.id || '')
  const [patientName, setPatientName] = useState('')
  const [queue, setQueue] = useState(null)
  const [message, setMessage] = useState('')

  const loadQueue = useCallback(() => {
    if (!selectedDept) return
    fetch(`${api}/queue/${selectedDept}`)
      .then(r => r.json())
      .then(data => {
        data.waiting.sort((a, b) => a.number - b.number)
        setQueue(data)
      })
  }, [selectedDept, api])

  useEffect(() => {
    loadQueue()
    const interval = setInterval(loadQueue, REFRESH_INTERVAL)
    return () => clearInterval(interval)
  }, [loadQueue])

  const addPatient = () => {
    fetch(`${api}/queue/${selectedDept}/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientName: patientName.trim() || null })
    })
      .then(r => r.json())
      .then(ticket => {
        setMessage(`Ticket ${ticket.number} added!`)
        setPatientName('')
        loadQueue()
        setTimeout(() => setMessage(''), 3000)
      })
  }

  const callNext = () => {
    fetch(`${api}/queue/${selectedDept}/call-next`, { method: 'POST' })
      .then(r => r.json())
      .then(patient => {
        setMessage(`Calling ticket ${patient.number} - ${patient.name}`)
        loadQueue()
        setTimeout(() => setMessage(''), 3000)
      })
      .catch(err => setMessage('No patients waiting'))
  }

  const completePatient = (ticketNumber) => {
    fetch(`${api}/queue/${selectedDept}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketNumber })
    })
      .then(r => r.json())
      .then(() => {
        setMessage(`Ticket ${ticketNumber} completed`)
        loadQueue()
        setTimeout(() => setMessage(''), 3000)
      })
  }

  const dept = queue || { waiting: [], name: departments.find(d => d.id === selectedDept)?.name }

  return (
    <div className="admin-panel">
      <div className="dept-selector">
        <label>Department:</label>
        <select value={selectedDept} onChange={e => setSelectedDept(e.target.value)}>
          {departments.map(d => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {message && <div className="message">{message}</div>}

      <div className="add-patient">
        <input
          type="text"
          placeholder="Patient name (optional)"
          value={patientName}
          onChange={e => setPatientName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && addPatient()}
        />
        <button onClick={addPatient}>Add Patient</button>
        <button className="primary" onClick={callNext}>Call Next</button>
      </div>

      <div className="queue-list">
        <h3>Queue - {dept.name}</h3>
        {dept.waiting.length === 0 && <p className="empty">No patients in queue</p>}
        <table>
          <thead>
            <tr>
              <th>Number</th>
              <th>Name</th>
              <th>Status</th>
              <th>Wait Time</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {dept.waiting.map(patient => {
              const waitMs = patient.callTime
                ? new Date(patient.callTime) - new Date(patient.checkInTime)
                : new Date() - new Date(patient.checkInTime)
              const waitMin = Math.floor(waitMs / 60000)
              const waitSec = Math.floor((waitMs % 60000) / 1000)

              return (
                <tr key={patient.number} className={`status-${patient.status}`}>
                  <td>{patient.number}</td>
                  <td>{patient.name}</td>
                  <td>
                    <span className={`badge badge-${patient.status}`}>
                      {patient.status}
                    </span>
                  </td>
                  <td>{waitMin}m {waitSec}s</td>
                  <td>
                    {patient.status === 'serving' && (
                      <button onClick={() => completePatient(patient.number)}>
                        Complete
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DisplayScreen({ departments, api }) {
  const [selectedDept, setSelectedDept] = useState(departments[0]?.id || '')
  const [display, setDisplay] = useState(null)

  useEffect(() => {
    const loadDisplay = () => {
      if (!selectedDept) return
      fetch(`${api}/display/${selectedDept}`)
        .then(r => r.json())
        .then(setDisplay)
    }
    loadDisplay()
    const interval = setInterval(loadDisplay, 2000)
    return () => clearInterval(interval)
  }, [selectedDept, api])

  const deptName = departments.find(d => d.id === selectedDept)?.name

  return (
    <div className="display-screen">
      <div className="dept-selector">
        <label>Display for:</label>
        <select value={selectedDept} onChange={e => setSelectedDept(e.target.value)}>
          {departments.map(d => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      <div className="display-panel">
        <h2>{deptName}</h2>
        <div className="now-serving">
          <div className="label">Now Serving</div>
          <div className="number">
            {display?.currentNumber || '---'}
          </div>
          {display?.currentName && (
            <div className="name">{display.currentName}</div>
          )}
        </div>
        <div className="stats">
          <div className="stat">
            <div className="stat-label">Waiting</div>
            <div className="stat-value">{display?.waitingCount ?? 0}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Last Number</div>
            <div className="stat-value">{display?.lastNumber ?? 0}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App