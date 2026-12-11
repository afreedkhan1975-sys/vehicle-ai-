import axios from 'axios';

interface TestResult {
  id: number;
  category: string;
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
}

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';

async function runTestSuite() {
  console.log('🚀 Starting Real Integration Test Suite for AeroTwin AI...\n');
  const results: TestResult[] = [];
  let testId = 1;

  const runCase = async (category: string, name: string, fn: () => Promise<void>) => {
    const start = Date.now();
    try {
      await fn();
      results.push({ id: testId++, category, name, passed: true, durationMs: Date.now() - start });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || String(err);
      results.push({ id: testId++, category, name, passed: false, durationMs: Date.now() - start, error: msg });
    }
  };

  const assert = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(msg);
  };

  const authEmail = `test_${Date.now()}@aerotwin.ai`;
  const otherEmail = `other_${Date.now()}@aerotwin.ai`;
  let token = '';
  let refreshToken = '';
  let otherToken = '';
  let vehicleId = '';
  let tripId = '';
  let maintenanceId = '';
  let docId = '';

  // 1. Enterprise Auth & Security
  await runCase('Auth & Security', 'Reject unauthenticated access to /vehicles', async () => {
    try {
      await axios.get(`${BASE_URL}/vehicles`);
      throw new Error('Expected 401');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401, got ${err?.response?.status}`);
    }
  });

  await runCase('Auth & Security', 'Reject weak password on register', async () => {
    try {
      await axios.post(`${BASE_URL}/auth/register`, {
        name: 'Weak User',
        email: `weak_${Date.now()}@aerotwin.ai`,
        phone: '9876543210',
        password: 'short',
      });
      throw new Error('Expected 400');
    } catch (err: any) {
      assert(err?.response?.status === 400, `Expected 400, got ${err?.response?.status}`);
    }
  });

  await runCase('Auth & Security', 'Register user with strong password & receive refresh token', async () => {
    const res = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Automated Tester',
      email: authEmail,
      phone: '9876543210',
      password: 'Password123!',
    });
    assert(res.status === 201 && !!res.data.token && !!res.data.refreshToken, 'Missing access/refresh token');
    token = res.data.token;
    refreshToken = res.data.refreshToken;
  });

  await runCase('Auth & Security', 'Rotate refresh token and detect token replay', async () => {
    const oldRefresh = refreshToken;
    const rotRes = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken: oldRefresh });
    assert(rotRes.status === 200 && !!rotRes.data.token && !!rotRes.data.refreshToken, 'Refresh rotation failed');
    token = rotRes.data.token;
    const rotatedRefresh = rotRes.data.refreshToken;

    // Replay old refresh token -> must return 401 and revoke the family
    try {
      await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken: oldRefresh });
      throw new Error('Expected replay 401');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401 on replay, got ${err?.response?.status}`);
    }

    // Subsequent refresh using rotatedRefresh must also fail because family was revoked
    try {
      await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken: rotatedRefresh });
      throw new Error('Expected family revocation 401');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401 on revoked family, got ${err?.response?.status}`);
    }
  });

  await runCase('Auth & Security', 'Reject duplicate registration', async () => {
    try {
      await axios.post(`${BASE_URL}/auth/register`, {
        name: 'Dup User',
        email: authEmail,
        phone: '9876543210',
        password: 'Password123!',
      });
      throw new Error('Expected 409');
    } catch (err: any) {
      assert(err?.response?.status === 409, `Expected 409, got ${err?.response?.status}`);
    }
  });

  await runCase('Auth & Security', 'Login seeded demo user (alex@aerotwin.ai)', async () => {
    const res = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'alex@aerotwin.ai',
      password: 'password123',
    });
    assert(res.status === 200 && !!res.data.token && res.data.user.email === 'alex@aerotwin.ai', 'Seeded demo login failed');
  });

  await runCase('Auth & Security', 'Anti-enumeration & progressive lockout (5 failed attempts)', async () => {
    try {
      await axios.post(`${BASE_URL}/auth/login`, { email: `missing_${Date.now()}@aerotwin.ai`, password: 'Password123!' });
      throw new Error('Expected 401');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401 for missing email (no 404 enumeration), got ${err?.response?.status}`);
    }

    const lockEmail = `lock_${Date.now()}@aerotwin.ai`;
    await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Lock Tester',
      email: lockEmail,
      phone: '9876543210',
      password: 'Password123!',
    });
    let finalStatus = 0;
    for (let i = 0; i < 5; i++) {
      try {
        await axios.post(`${BASE_URL}/auth/login`, { email: lockEmail, password: 'WrongPassword1!' });
      } catch (err: any) {
        finalStatus = err?.response?.status;
      }
    }
    assert(finalStatus === 423, `Expected 423 Locked on 5th failed attempt, got ${finalStatus}`);
  });

  await runCase('Auth & Security', 'Login with valid credentials & check active sessions', async () => {
    const res = await axios.post(`${BASE_URL}/auth/login`, { email: authEmail, password: 'Password123!' });
    assert(res.status === 200 && !!res.data.token && !!res.data.refreshToken, 'Login failed');
    token = res.data.token;
    refreshToken = res.data.refreshToken;

    const sessRes = await axios.get(`${BASE_URL}/auth/sessions`, { headers: { Authorization: `Bearer ${token}` } });
    assert(sessRes.status === 200 && sessRes.data.length >= 1, 'Active sessions missing');
  });

  await runCase('Auth & Security', 'Update profile (/auth/me PUT)', async () => {
    const res = await axios.put(
      `${BASE_URL}/auth/me`,
      { name: 'Updated Tester', location: 'Bengaluru, KA', twoFactorEnabled: false },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert(res.status === 200 && res.data.name === 'Updated Tester', 'Profile update failed');
  });

  await runCase('Auth & Security', 'Change password, forgot/reset password & token revocation', async () => {
    const oldToken = token;
    const chgRes = await axios.post(
      `${BASE_URL}/auth/change-password`,
      { currentPassword: 'Password123!', newPassword: 'NewPass456!' },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert(chgRes.status === 200 && chgRes.data.success === true && !!chgRes.data.token, 'Change password failed');

    // Old token must now be rejected due to tokenVersion bump
    try {
      await axios.get(`${BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${oldToken}` } });
      throw new Error('Expected revoked token 401');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401 for old token after password change, got ${err?.response?.status}`);
    }

    // Forgot password for unknown email returns uniform 200 (no enumeration)
    const unknownForgot = await axios.post(`${BASE_URL}/auth/forgot-password`, { email: `nobody_${Date.now()}@aerotwin.ai` });
    assert(unknownForgot.status === 200 && unknownForgot.data.success === true, 'Forgot password leaked existence');

    const forgotRes = await axios.post(`${BASE_URL}/auth/forgot-password`, { email: authEmail });
    assert(forgotRes.status === 200 && !!forgotRes.data.token, 'Forgot password token missing');

    const resetRes = await axios.post(`${BASE_URL}/auth/reset-password`, {
      email: authEmail,
      token: forgotRes.data.token,
      newPassword: 'ResetPass789!',
    });
    assert(resetRes.status === 200 && resetRes.data.success === true, 'Reset password failed');

    const reloginRes = await axios.post(`${BASE_URL}/auth/login`, { email: authEmail, password: 'ResetPass789!' });
    assert(reloginRes.status === 200 && !!reloginRes.data.token, 'Login after password reset failed');
    token = reloginRes.data.token;
    refreshToken = reloginRes.data.refreshToken;
  });

  await runCase('Auth & Security', 'Enable 2FA via OTP and enforce 2FA challenge on login', async () => {
    const sendRes = await axios.post(`${BASE_URL}/auth/send-otp`, {}, { headers: { Authorization: `Bearer ${token}` } });
    assert(sendRes.status === 200 && !!sendRes.data.devOtp, 'OTP send failed');
    const verifyRes = await axios.post(
      `${BASE_URL}/auth/verify-otp`,
      { code: sendRes.data.devOtp },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert(verifyRes.status === 200 && verifyRes.data.success === true, 'OTP verify failed');

    // Now logging in must require 2FA challenge instead of issuing token directly
    const step1 = await axios.post(`${BASE_URL}/auth/login`, { email: authEmail, password: 'ResetPass789!' });
    assert(step1.status === 200 && step1.data.requiresTwoFactor === true && !!step1.data.challengeToken && !step1.data.token, '2FA was not enforced on login');

    const step2 = await axios.post(`${BASE_URL}/auth/login-2fa`, {
      challengeToken: step1.data.challengeToken,
      code: step1.data.devOtp,
      rememberMe: true,
    });
    assert(step2.status === 200 && !!step2.data.token && !!step2.data.refreshToken, '2FA login completion failed');
    token = step2.data.token;
  });

  await runCase('Auth & Security', 'Register second user for tenant isolation check', async () => {
    const res = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Other User',
      email: otherEmail,
      phone: '9999999999',
      password: 'Password123!',
    });
    otherToken = res.data.token;
    assert(!!otherToken, 'Missing other user token');
  });

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // 2. Vehicles CRUD & Isolation
  await runCase('Vehicles', 'Create vehicle with rangeKm', async () => {
    const res = await axios.post(
      `${BASE_URL}/vehicles`,
      {
        name: 'Test Porsche Taycan',
        brand: 'Porsche',
        model: 'Taycan 4S',
        year: 2024,
        fuelType: 'Electric',
        transmission: 'Automatic',
        mileage: 3000,
        rangeKm: 480,
        engineHealth: 98,
        batteryHealth: 96,
        brakeHealth: 92,
        tyreHealth: 90,
        overallHealth: 94,
        plateNumber: 'TN 01 EV 2026',
      },
      authHeaders
    );
    assert(res.status === 201 && !!res.data._id, 'Vehicle creation failed');
    vehicleId = res.data._id;
  });

  await runCase('Vehicles', 'Get and update vehicle by ID', async () => {
    const res = await axios.get(`${BASE_URL}/vehicles/${vehicleId}`, authHeaders);
    assert(res.status === 200 && res.data._id === vehicleId, 'Vehicle fetch by ID failed');

    const updRes = await axios.put(`${BASE_URL}/vehicles/${vehicleId}`, { rangeKm: 500 }, authHeaders);
    assert(updRes.status === 200 && updRes.data.rangeKm === 500, 'Vehicle update failed');
  });

  await runCase('Vehicles', 'Enforce user isolation on vehicle fetch', async () => {
    const res = await axios.get(`${BASE_URL}/vehicles`, { headers: { Authorization: `Bearer ${otherToken}` } });
    assert(Array.isArray(res.data) && res.data.length === 0, 'Other user saw private vehicle');
  });

  // 3. Trip Analyze & Trips CRUD
  await runCase('Trips & AI', 'Analyze trip route and return vehicleName', async () => {
    const res = await axios.post(
      `${BASE_URL}/trip-analyze`,
      { from: 'Chennai', to: 'Bengaluru', vehicleId },
      authHeaders
    );
    assert(res.status === 200 && res.data.distanceKm > 0 && res.data.vehicleName === 'Test Porsche Taycan', 'Trip analyze assertion failed');
  });

  await runCase('Trips & AI', 'Create, complete, and delete trip', async () => {
    const createRes = await axios.post(
      `${BASE_URL}/trips`,
      { from: 'Chennai', to: 'Pondicherry', date: '2026-12-20', distance: 155, status: 'Planned', vehicle: 'Test Porsche Taycan' },
      authHeaders
    );
    tripId = createRes.data._id;
    assert(createRes.status === 201 && !!tripId, 'Trip create failed');

    const updRes = await axios.put(`${BASE_URL}/trips/${tripId}`, { status: 'Completed' }, authHeaders);
    assert(updRes.status === 200 && updRes.data.status === 'Completed', 'Trip update failed');

    const meRes = await axios.get(`${BASE_URL}/auth/me`, authHeaders);
    assert(meRes.status === 200 && meRes.data.totalTrips >= 1 && meRes.data.totalKm >= 155, 'User trip stats did not increment');

    const delRes = await axios.delete(`${BASE_URL}/trips/${tripId}`, authHeaders);
    assert(delRes.status === 200, 'Trip delete failed');
  });

  // 4. Maintenance CRUD
  await runCase('Maintenance', 'Create, complete, and delete maintenance item', async () => {
    const createRes = await axios.post(
      `${BASE_URL}/maintenance`,
      { title: 'Brake Check', vehicle: 'Test Porsche Taycan', dueDate: '2027-01-15', priority: 'High', estimatedCost: '₹4,500' },
      authHeaders
    );
    maintenanceId = createRes.data._id;
    assert(createRes.status === 201 && !!maintenanceId, 'Maintenance create failed');

    const updRes = await axios.put(`${BASE_URL}/maintenance/${maintenanceId}`, { status: 'Completed' }, authHeaders);
    assert(updRes.status === 200 && updRes.data.status === 'Completed', 'Maintenance complete failed');

    const delRes = await axios.delete(`${BASE_URL}/maintenance/${maintenanceId}`, authHeaders);
    assert(delRes.status === 200, 'Maintenance delete failed');
  });

  // 5. Scans & Notifications
  await runCase('Scans & Alerts', 'Create and list diagnostic scans (including OBD-II update)', async () => {
    const createRes = await axios.post(
      `${BASE_URL}/scans`,
      {
        vehicleId,
        scanSource: 'obd-ii',
        obdSnapshot: { engineHealth: 91, batteryHealth: 95, brakeHealth: 89, tyreHealth: 87, odometerKm: 3150 },
        updateVehicleTelemetry: true,
      },
      authHeaders
    );
    assert(createRes.status === 201 && createRes.data.score === 91, 'OBD scan create failed');

    const vRes = await axios.get(`${BASE_URL}/vehicles/${vehicleId}`, authHeaders);
    assert(vRes.status === 200 && vRes.data.mileage === 3150, 'OBD telemetry sync did not update vehicle');

    const listRes = await axios.get(`${BASE_URL}/scans`, authHeaders);
    assert(listRes.status === 200 && listRes.data.length >= 1, 'Scan list failed');
  });

  await runCase('Scans & Alerts', 'Fetch aggregated notifications', async () => {
    const res = await axios.get(`${BASE_URL}/notifications`, authHeaders);
    assert(res.status === 200 && Array.isArray(res.data), 'Notifications fetch failed');
  });

  await runCase('Trips & AI', 'AI Chat multi-turn persistence & clear history', async () => {
    const res = await axios.post(`${BASE_URL}/chat`, { message: 'How is my Porsche Taycan?' }, authHeaders);
    assert(
      res.status === 200 &&
      typeof res.data.reply === 'string' &&
      res.data.reply.length > 0 &&
      !res.data.reply.includes('Gemini API Error'),
      `Chat returned error: ${res.data.reply}`
    );

    const histRes = await axios.get(`${BASE_URL}/chat/history`, authHeaders);
    assert(histRes.status === 200 && histRes.data.length >= 2, 'Chat history not persisted');

    const clearRes = await axios.delete(`${BASE_URL}/chat/history`, authHeaders);
    assert(clearRes.status === 200 && clearRes.data.success === true, 'Chat clear failed');
  });

  // 6. Documents & Stations
  await runCase('Documents & Stations', 'Create document with attachment and delete', async () => {
    const createRes = await axios.post(
      `${BASE_URL}/documents`,
      {
        title: 'Test Insurance',
        type: 'Insurance',
        vehicle: 'Test Porsche Taycan',
        documentNumber: 'POL-1234',
        expiryDate: '2027-12-31',
        fileUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      },
      authHeaders
    );
    docId = createRes.data._id;
    assert(createRes.status === 201 && !!docId && !!createRes.data.fileUrl, 'Document create with attachment failed');

    const delRes = await axios.delete(`${BASE_URL}/documents/${docId}`, authHeaders);
    assert(delRes.status === 200, 'Document delete failed');
  });

  await runCase('Documents & Stations', 'List stations by GPS coords and reserve EV plug slot', async () => {
    const listRes = await axios.get(`${BASE_URL}/stations`, { params: { lat: 12.9815, lon: 80.1636, radiusKm: 30 } });
    assert(listRes.status === 200 && listRes.data.length > 0, 'Stations fetch failed');

    const curated = listRes.data.find((s: any) => s.source === 'curated') || listRes.data[0];
    const prevPlugs = curated.availablePlugs;
    const res = await axios.post(`${BASE_URL}/stations/${curated.id}/reserve`, {}, authHeaders);
    assert(res.status === 201 && res.data.availablePlugs === prevPlugs - 1 && !!res.data.slotCode, 'Plug reservation failed');
  });

  // Cleanup vehicle
  await runCase('Cleanup', 'Delete test vehicle', async () => {
    const res = await axios.delete(`${BASE_URL}/vehicles/${vehicleId}`, authHeaders);
    assert(res.status === 200, 'Vehicle delete failed');
  });

  await runCase('Auth & Security', 'Logout all devices revokes active access tokens immediately', async () => {
    const res = await axios.post(`${BASE_URL}/auth/logout-all`, {}, authHeaders);
    assert(res.status === 200 && res.data.success === true, 'Logout all failed');

    try {
      await axios.get(`${BASE_URL}/auth/me`, authHeaders);
      throw new Error('Expected 401 after logout-all');
    } catch (err: any) {
      assert(err?.response?.status === 401, `Expected 401 after logout-all, got ${err?.response?.status}`);
    }
  });

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log(`\n========================================`);
  console.log(`📊 REAL INTEGRATION TEST RESULTS`);
  console.log(`Total: ${results.length} | Passed: ${passedCount} ✅ | Failed: ${failedCount} ❌`);
  console.log(`========================================\n`);

  results.forEach((r) => {
    console.log(`${r.passed ? '✅' : '❌'} #${r.id} [${r.category}] ${r.name} (${r.durationMs}ms)${r.error ? ` -> ${r.error}` : ''}`);
  });

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
