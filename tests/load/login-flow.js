import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Counter } from "k6/metrics";

const BASE_URL = __ENV.API_URL || "http://localhost:4000/api/v1";

const failRate = new Rate("failed_requests");
const loginSuccess = new Counter("login_success");
const loginFailed = new Counter("login_failed");

export const options = {
  stages: [
    { duration: "10s", target: parseInt(__ENV.STAGES || "5") },
    { duration: "30s", target: parseInt(__ENV.STAGES || "5") },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    failed_requests: ["rate<0.05"],
    http_req_duration: ["p(95)<2000"],
  },
};

const USERS = [
  { email: "admin@test.com", password: "Test1234!" },
  { email: "dev@test.com", password: "Test1234!" },
  { email: "reviewer@test.com", password: "Test1234!" },
];

export default function () {
  group("Login flow", () => {
    const user = USERS[Math.floor(Math.random() * USERS.length)];

    const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({
      email: user.email,
      password: user.password,
    }), {
      headers: { "Content-Type": "application/json" },
    });

    const passed = check(res, {
      "status is 200": (r) => r.status === 200,
      "has accessToken": (r) => r.json("accessToken") !== undefined,
    });

    failRate.add(!passed);
    if (passed) loginSuccess.add(1);
    else loginFailed.add(1);

    if (res.json("accessToken")) {
      const me = http.get(`${BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${res.json("accessToken")}` },
      });

      check(me, {
        "me endpoint works": (r) => r.status === 200,
        "has email": (r) => r.json("email") !== undefined,
      });
    }
  });

  sleep(1);
}
