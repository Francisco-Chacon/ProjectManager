import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Trend } from "k6/metrics";

const BASE_URL = __ENV.API_URL || "http://localhost:4000/api/v1";
const failRate = new Rate("failed_requests");
const apiLatency = new Trend("api_latency");

export const options = {
  vus: parseInt(__ENV.STAGES || "3"),
  duration: __ENV.DURATION || "30s",
  thresholds: {
    failed_requests: ["rate<0.05"],
    api_latency: ["p(95)<3000"],
    http_req_duration: ["p(95)<5000"],
  },
};

function getToken() {
  const start = Date.now();
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({
    email: "dev@test.com",
    password: "Test1234!",
  }), { headers: { "Content-Type": "application/json" } });
  apiLatency.add(Date.now() - start);
  return res.json("accessToken");
}

export default function () {
  group("Smoke test", () => {
    const token = getToken();
    if (!token) failRate.add(1);

    if (token) {
      const headers = { Authorization: `Bearer ${token}` };

      const health = http.get(`${BASE_URL}/health`);
      check(health, { "health ok": (r) => r.status === 200 });

      const me = http.get(`${BASE_URL}/auth/me`, { headers });
      check(me, { "me ok": (r) => r.status === 200 });

      const dashboard = http.get(`${BASE_URL}/dashboard`, { headers });
      const dashOk = check(dashboard, { "dashboard ok": (r) => r.status === 200 });
      failRate.add(!dashOk);
    }
  });

  sleep(1);
}
