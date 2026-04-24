import http from 'k6/http';
import { check, group, sleep } from 'k6';

// Конфигурация через переменные окружения (с дефолтами)
const BASE_URL = __ENV.BASE_URL || 'http://dev.voting.local';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'test@test.com';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'loadtest123';
const VUS = __ENV.VUS ? parseInt(__ENV.VUS, 10) : 10;
const DURATION = __ENV.DURATION || '30s';
const DEBUG = (__ENV.DEBUG === '1' || __ENV.DEBUG === 'true');

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    // Пример порогов — настроьте под своё SLA
    'http_req_failed': ['rate<0.05'], // не более 5% ошибок
    'http_req_duration': ['p(95)<1000'], // 95% < 1000ms
  },
};

function postJson(url, payload, params = {}) {
  const headers = Object.assign({'Content-Type': 'application/json'}, params.headers || {});
  return http.post(url, JSON.stringify(payload), { headers });
}

export default function () {
  group('auth: successful login + verify', function () {
    const loginRes = postJson(`${BASE_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    check(loginRes, {
      'login status 200': (r) => r.status === 200,
      'login returns json': (r) => {
        try { return r.headers['Content-Type'] && r.json(); } catch (e) { return false; }
      },
    });

    if (DEBUG && loginRes.status !== 200) {
      // Лимитируем вывод тела до первых 2000 символов, чтобы не засорять лог
      console.error(`LOGIN FAILED status=${loginRes.status} body=${loginRes.body ? loginRes.body.substring(0,2000) : '<empty>'}`);
    }

    let token = null;
    try {
      const body = loginRes.json();
      token = body && (body.access_token || body.token || body.data && body.data.access_token);
    } catch (e) {
      // noop
    }

    if (token) {
      const verifyRes = http.get(`${BASE_URL}/api/auth/verify`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      check(verifyRes, {
        'verify status 200': (r) => r.status === 200,
      });

      if (DEBUG && verifyRes.status !== 200) {
        console.error(`VERIFY FAILED status=${verifyRes.status} body=${verifyRes.body ? verifyRes.body.substring(0,2000) : '<empty>'}`);
      }
    }
  });

  group('auth: failed login', function () {
    const badRes = postJson(`${BASE_URL}/api/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD + '_wrong',
    });

    // Ожидаем 401/400/403 в случае неверных данных — адаптируйте под ваш бекенд
    check(badRes, {
      'bad login returns 4xx': (r) => r.status >= 400 && r.status < 500,
    });

    if (DEBUG && !(badRes.status >= 400 && badRes.status < 500)) {
      console.error(`BAD-LOGIN unexpected status=${badRes.status} body=${badRes.body ? badRes.body.substring(0,2000) : '<empty>'}`);
    }
  });

  // Небольшая пауза между итерациями
  sleep(Math.random() * 1.5 + 0.1);
}
