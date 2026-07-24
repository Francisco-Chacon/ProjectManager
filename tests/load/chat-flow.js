import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.API_URL || "http://localhost:4000/api/v1";
const failRate = new Rate("failed_requests");

export const options = {
  stages: [
    { duration: "10s", target: parseInt(__ENV.STAGES || "5") },
    { duration: "30s", target: parseInt(__ENV.STAGES || "5") },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    failed_requests: ["rate<0.05"],
    http_req_duration: ["p(95)<5000"],
  },
};

function getToken() {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({
    email: "dev@test.com",
    password: "Test1234!",
  }), { headers: { "Content-Type": "application/json" } });
  return res.json("accessToken");
}

export default function () {
  group("Chat flow", () => {
    const token = getToken();
    if (!token) return;

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    const conversation = http.post(`${BASE_URL}/conversations`, JSON.stringify({
      title: `Load test ${__VU}-${__ITER}`,
      model: "openai/gpt-4o",
    }), { headers });

    const convOk = check(conversation, {
      "conversation created": (r) => r.status === 201,
    });
    failRate.add(!convOk);
    if (!convOk) return;

    const convId = conversation.json("id");

    const msg = http.post(`${BASE_URL}/conversations/${convId}/messages`, JSON.stringify({
      role: "user",
      content: "Resumí el proyecto en 3 líneas",
    }), { headers });

    const msgOk = check(msg, {
      "message sent": (r) => r.status === 201,
    });
    failRate.add(!msgOk);

    const listMsg = http.get(`${BASE_URL}/conversations/${convId}/messages`, { headers });
    check(listMsg, {
      "messages listed": (r) => r.status === 200,
    });
  });

  sleep(2);
}
