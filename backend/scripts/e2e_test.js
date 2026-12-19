const axios = require('axios');

const BASE = 'http://127.0.0.1:5000/api';

async function run() {
  // 1. Health check (Backend + FastAPI AI Service)
  const health = await axios.get(`${BASE}/health`);
  console.log('1. /api/health:', health.data);
  if (health.data.status !== 'ok' || health.data.aiService !== 'ok') {
    throw new Error('Health check failed: AI service not reachable from backend');
  }

  // 2. Employee Login
  const empLogin = await axios.post(`${BASE}/auth/login`, {
    email: 'arjun@nexaface.io',
    password: 'Employee@123',
  });
  const empToken = empLogin.data.token;
  console.log('2. Employee login OK:', empLogin.data.user.employeeId);

  // 3. RBAC Check: Employee blocked from Admin route
  try {
    await axios.get(`${BASE}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    throw new Error('RBAC failed: employee accessed admin route');
  } catch (err) {
    if (err.response?.status !== 403) throw err;
    console.log('3. RBAC check OK: employee received 403 on /admin/dashboard');
  }

  // 4. Admin Login & Dashboard
  const adminLogin = await axios.post(`${BASE}/auth/login`, {
    email: 'admin@nexaface.io',
    password: 'Admin@123',
  });
  const adminToken = adminLogin.data.token;
  const dash = await axios.get(`${BASE}/admin/dashboard`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  console.log('4. Admin dashboard OK, activeEmployees:', dash.data.stats.activeEmployees);

  // 5. Manual fallback check-in + duplicate prevention
  const manualRes = await axios.post(
    `${BASE}/attendance/manual`,
    { reason: 'E2E automated integration check' },
    { headers: { Authorization: `Bearer ${empToken}` } }
  );
  console.log('5. Manual check-in OK:', manualRes.status);

  try {
    await axios.post(
      `${BASE}/attendance/manual`,
      { reason: 'Duplicate check' },
      { headers: { Authorization: `Bearer ${empToken}` } }
    );
    throw new Error('Duplicate prevention failed');
  } catch (err) {
    if (err.response?.status !== 409) throw err;
    console.log('6. Duplicate attendance prevention OK (409 Conflict)');
  }

  // 7. CSV Export
  const csvRes = await axios.get(`${BASE}/admin/attendance/export`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  if (!csvRes.data.includes('Employee ID,Name,Department')) {
    throw new Error('CSV export missing expected header');
  }
  console.log('7. CSV export OK');

  console.log('\nALL E2E INTEGRATION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('E2E Test Failed:', err.response?.data || err.message);
  process.exit(1);
});
