import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.API_URL || "http://localhost:4000/api/v1";
const failRate = new Rate("failed_requests");

export const options = {
  stages: [
    { duration: "10s", target: parseInt(__ENV.STAGES || "3") },
    { duration: "30s", target: parseInt(__ENV.STAGES || "3") },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    failed_requests: ["rate<0.05"],
    http_req_duration: ["p(95)<8000"],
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
  group("Task flow", () => {
    const token = getToken();
    if (!token) return;

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    const task = http.post(`${BASE_URL}/tasks`, JSON.stringify({
      title: `Load test task ${__VU}-${__ITER}`,
      description: "Tarea generada por load test",
      type: "modification",
    }), { headers });

    const taskOk = check(task, {
      "task created": (r) => r.status === 201,
    });
    failRate.add(!taskOk);
    if (!taskOk) return;

    const taskId = task.json("id");

    const getTask = http.get(`${BASE_URL}/tasks/${taskId}`, { headers });
    check(getTask, {
      "task retrieved": (r) => r.status === 200,
    });

    const listTasks = http.get(`${BASE_URL}/tasks?limit=10`, { headers });
    check(listTasks, {
      "tasks listed": (r) => r.status === 200,
    });
  });

  sleep(3);
}
