import http from 'k6/http';
import { check, sleep } from 'k6';

// Только login endpoint — чтобы нагрузить bcrypt/аутентификацию
const BASE_URL = __ENV.BASE_URL || 'http://dev.voting.local';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'test@test.com';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'loadtest123';
const DEBUG = (__ENV.DEBUG === '1' || __ENV.DEBUG === 'true');

export let options = {
  vus: __ENV.VUS ? parseInt(__ENV.VUS, 10) : 10,
  duration: __ENV.DURATION || '30s',
  // убираем агрессивные thresholds — для измерений они мешают
};

function postJson(url, payload) {
  return http.post(url, JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } });
}

export default function () {
  const res = postJson(`${BASE_URL}/api/auth/login`, { email: TEST_EMAIL, password: TEST_PASSWORD });

  check(res, {
    'login status is 200': (r) => r.status === 200,
  });

  if (DEBUG && res.status !== 200) {
    console.error(`LOGIN FAIL status=${res.status} body=${res.body ? res.body.substring(0,2000) : '<empty>'}`);
  }

  // Минимальная пауза, чтобы VU не вызывал бесконечные запросы подряд
  sleep(0.1);
}
