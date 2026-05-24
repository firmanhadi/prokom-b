const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading data:', err);
  }
  return { departments: {}, queues: {} };
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

const defaultDepartments = [
  { id: 'general', name: 'General Medicine' },
  { id: 'pediatric', name: 'Pediatric' },
  { id: 'dental', name: 'Dental' },
  { id: 'emergency', name: 'Emergency' }
];

app.get('/api/departments', (req, res) => {
  const data = loadData();
  if (!data.departments || Object.keys(data.departments).length === 0) {
    const initialData = { departments: {}, queues: {} };
    defaultDepartments.forEach(dept => {
      initialData.departments[dept.id] = { ...dept, currentNumber: 0, waiting: [] };
    });
    saveData(initialData);
    res.json(defaultDepartments);
  } else {
    res.json(Object.values(data.departments));
  }
});

app.get('/api/queue/:departmentId', (req, res) => {
  const { departmentId } = req.params;
  const data = loadData();
  const dept = data.departments[departmentId];
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }
  res.json(dept);
});

app.post('/api/queue/:departmentId/add', (req, res) => {
  const { departmentId } = req.params;
  const { patientName } = req.body;
  const data = loadData();
  
  if (!data.departments[departmentId]) {
    return res.status(404).json({ error: 'Department not found' });
  }
  
  const dept = data.departments[departmentId];
  dept.currentNumber++;
  const ticket = {
    number: dept.currentNumber,
    name: patientName || `Patient ${dept.currentNumber}`,
    checkInTime: new Date().toISOString(),
    status: 'waiting'
  };
  dept.waiting.push(ticket);
  
  saveData(data);
  res.json(ticket);
});

app.post('/api/queue/:departmentId/call-next', (req, res) => {
  const { departmentId } = req.params;
  const data = loadData();
  
  if (!data.departments[departmentId]) {
    return res.status(404).json({ error: 'Department not found' });
  }
  
  const dept = data.departments[departmentId];
  const nextPatient = dept.waiting.find(p => p.status === 'waiting');
  
  if (!nextPatient) {
    return res.status(404).json({ error: 'No patients waiting' });
  }
  
  nextPatient.status = 'serving';
  nextPatient.callTime = new Date().toISOString();
  saveData(data);
  res.json(nextPatient);
});

app.post('/api/queue/:departmentId/complete', (req, res) => {
  const { departmentId } = req.params;
  const { ticketNumber } = req.body;
  const data = loadData();
  
  if (!data.departments[departmentId]) {
    return res.status(404).json({ error: 'Department not found' });
  }
  
  const dept = data.departments[departmentId];
  const patientIndex = dept.waiting.findIndex(p => p.number === ticketNumber);
  
  if (patientIndex === -1) {
    return res.status(404).json({ error: 'Patient not found' });
  }
  
  dept.waiting[patientIndex].status = 'completed';
  dept.waiting[patientIndex].completeTime = new Date().toISOString();
  saveData(data);
  res.json({ success: true });
});

app.get('/api/display/:departmentId', (req, res) => {
  const { departmentId } = req.params;
  const data = loadData();
  const dept = data.departments[departmentId];
  
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }
  
  const currentPatient = dept.waiting.find(p => p.status === 'serving');
  const waitingCount = dept.waiting.filter(p => p.status === 'waiting').length;
  
  res.json({
    department: dept.name,
    currentNumber: currentPatient ? currentPatient.number : null,
    currentName: currentPatient ? currentPatient.name : null,
    waitingCount,
    lastNumber: dept.currentNumber
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});