/**
 * AeroTwin AI — Baseline / Load Testing Script
 * Requirement: 100 Concurrent Virtual Users running continuously for 60 seconds (1 minute)
 * Outputs: RPS (req/sec), Min/Avg/P95/Max response times, total requests, error rate & per-endpoint breakdown.
 */
const http = require('http');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const API_BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000/api';
const VIRTUAL_USERS = Number(process.env.LOAD_VUS || 100);
const DURATION_MS = Number(process.env.LOAD_DURATION_MS || 60000); // 1 full minute (60s)

const httpAgent = new http.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 20 });

const ENDPOINTS = [
  { name: 'GET /api/db-status', path: '/db-status', auth: false },
  { name: 'GET /api/vehicles', path: '/vehicles', auth: true },
  { name: 'GET /api/trips', path: '/trips', auth: true },
  { name: 'GET /api/maintenance', path: '/maintenance', auth: true },
  { name: 'GET /api/scans', path: '/scans', auth: true },
  { name: 'GET /api/notifications', path: '/notifications', auth: true },
  { name: 'GET /api/documents', path: '/documents', auth: true },
  { name: 'GET /api/auth/me', path: '/auth/me', auth: true },
  { name: 'GET /api/location/config', path: '/location/config', auth: false },
  { name: 'GET /api/stations', path: '/stations', auth: false },
];

function summarizeLatencies(latencies) {
  if (latencies.length === 0) return { min: 0, avg: 0, p50: 0, p95: 0, max: 0 };
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const p50 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.5))];
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return {
    min: Number(sorted[0].toFixed(1)),
    avg: Number((sum / sorted.length).toFixed(1)),
    p50: Number(p50.toFixed(1)),
    p95: Number(p95.toFixed(1)),
    max: Number(sorted[sorted.length - 1].toFixed(1)),
  };
}

async function runBaselineLoadTest() {
  console.log(`\nStarting Baseline Load Test: ${VIRTUAL_USERS} Virtual Users continuously for ${DURATION_MS / 1000}s...`);

  const client = axios.create({
    baseURL: API_BASE,
    timeout: 10000,
    httpAgent,
    validateStatus: () => true,
  });

  // Authenticate once before ramp-up to simulate 100 active signed-in users
  const loginRes = await client.post('/auth/login', {
    email: 'alex@aerotwin.ai',
    password: 'password123',
  });
  if (loginRes.status !== 200 || !loginRes.data?.token) {
    throw new Error(`Load test setup login failed (${loginRes.status})`);
  }
  const token = loginRes.data.token;
  const authHeader = { Authorization: `Bearer ${token}` };

  const allLatencies = [];
  let totalRequests = 0;
  let successRequests = 0;
  let failedRequests = 0;
  const statusCounts = {};
  const perEndpoint = {};
  ENDPOINTS.forEach((e) => {
    perEndpoint[e.name] = { name: e.name, count: 0, ok: 0, fail: 0, latencies: [] };
  });

  const startTime = Date.now();
  const stopTime = startTime + DURATION_MS;

  const virtualUserLoop = async (vuIndex) => {
    let step = vuIndex;
    while (Date.now() < stopTime) {
      const target = ENDPOINTS[step % ENDPOINTS.length];
      step += 1;
      const reqStart = process.hrtime.bigint();
      try {
        const res = await client.get(target.path, target.auth ? { headers: authHeader } : undefined);
        const ms = Number(process.hrtime.bigint() - reqStart) / 1e6;
        totalRequests += 1;
        allLatencies.push(ms);
        statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;

        const bucket = perEndpoint[target.name];
        bucket.count += 1;
        bucket.latencies.push(ms);

        if (res.status >= 200 && res.status < 400) {
          successRequests += 1;
          bucket.ok += 1;
        } else {
          failedRequests += 1;
          bucket.fail += 1;
        }
      } catch {
        const ms = Number(process.hrtime.bigint() - reqStart) / 1e6;
        totalRequests += 1;
        failedRequests += 1;
        allLatencies.push(ms);
        statusCounts.ERR = (statusCounts.ERR || 0) + 1;
        const bucket = perEndpoint[target.name];
        bucket.count += 1;
        bucket.fail += 1;
        bucket.latencies.push(ms);
      }
      // Small realistic think-time pause (5ms) so VUs don't starve Node's event loop on localhost
      await new Promise((r) => setTimeout(r, 5));
    }
  };

  const progressInterval = setInterval(() => {
    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    console.log(`  [Load Progress ${elapsedSec}s/${DURATION_MS / 1000}s] Requests=${totalRequests} Success=${successRequests} Failed=${failedRequests}`);
  }, 15000);

  await Promise.all(Array.from({ length: VIRTUAL_USERS }, (_, idx) => virtualUserLoop(idx)));
  clearInterval(progressInterval);
  httpAgent.destroy();

  const actualDurationSec = Number(((Date.now() - startTime) / 1000).toFixed(2));
  const rps = Number((totalRequests / actualDurationSec).toFixed(2));
  const stats = summarizeLatencies(allLatencies);
  const successRatePct = totalRequests > 0 ? Number(((successRequests / totalRequests) * 100).toFixed(2)) : 0;
  const errorRatePct = Number((100 - successRatePct).toFixed(2));

  const endpointSummary = Object.values(perEndpoint).map((b) => {
    const s = summarizeLatencies(b.latencies);
    return {
      endpoint: b.name,
      requests: b.count,
      rps: Number((b.count / actualDurationSec).toFixed(2)),
      minMs: s.min,
      avgMs: s.avg,
      p95Ms: s.p95,
      maxMs: s.max,
      successRatePct: b.count > 0 ? Number(((b.ok / b.count) * 100).toFixed(2)) : 0,
      errors: b.fail,
    };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    virtualUsers: VIRTUAL_USERS,
    durationSec: actualDurationSec,
    totalRequests,
    successRequests,
    failedRequests,
    rps,
    responseTimeMs: stats,
    successRatePct,
    errorRatePct,
    statusCounts,
    endpoints: endpointSummary,
    passed: successRatePct >= 99 && stats.avg < 1000,
  };

  console.log('\n========================================');
  console.log('BASELINE / LOAD TEST RESULTS (100 VUs · 1 Min)');
  console.log(`Total Requests : ${totalRequests}`);
  console.log(`Duration       : ${actualDurationSec}s`);
  console.log(`Throughput RPS : ${rps} req/sec`);
  console.log(`Response Times : Min=${stats.min}ms | Avg=${stats.avg}ms | P95=${stats.p95}ms | Max=${stats.max}ms`);
  console.log(`Success Rate   : ${successRatePct}% (Errors=${failedRequests})`);
  console.log('========================================\n');

  fs.writeFileSync(path.join(__dirname, '..', 'results-load.json'), JSON.stringify(report, null, 2));
  return report;
}

if (require.main === module) {
  runBaselineLoadTest().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runBaselineLoadTest };
