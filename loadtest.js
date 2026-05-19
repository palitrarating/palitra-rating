import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "10s", target: 10 },  // разгон до 10 виртуальных юзеров
    { duration: "20s", target: 10 },  // удержание
    { duration: "10s", target: 0 },   // спад
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],      // <1% ошибок
    http_req_duration: ["p(95)<800"],    // 95% запросов быстрее 800ms
  },
};

const BASE = "http://localhost:3000";

// Вставь сюда sessionId (если тестишь приватные API)
const SESSION_ID = "__PUT_SESSION_ID_HERE__";

export default function () {
  const headers = SESSION_ID
    ? { headers: { Cookie: `sessionId=${SESSION_ID}` } }
    : {};

  // 1) публичная страница
  const r1 = http.get(`${BASE}/`, headers);
  check(r1, { "GET / status 200/3xx": (r) => r.status < 400 });

  // 2) защищённый API (пример — под сотрудника)
  const r2 = http.get(`${BASE}/api/app/requests?limit=50`, headers);
  check(r2, { "GET /api/app/requests ok": (r) => r.status === 200 });

  // 3) директорская аналитика (если sessionId директора)
  const r3 = http.get(`${BASE}/api/director/overview?days=30`, headers);
  check(r3, { "GET /api/director/overview ok": (r) => r.status === 200 || r.status === 403 });

  sleep(1);
}