import http from "k6/http";
import { check } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  scenarios: {
    report: {
      executor: "constant-vus",
      vus: 20,
      duration: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<200"],
  },
};

export function setup() {
  const res = http.post(
    `${BASE}/auth/login`,
    JSON.stringify({ email: "loadtest@mail.com", password: "matkhau123" }),
    { headers: { "Content-Type": "application/json" } },
  );
  return { token: res.json("accessToken") };
}

export default function ({ token }) {
  const res = http.get(`${BASE}/reports/monthly?year=2026`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  check(res, {
    "status 200": (r) => r.status === 200,
    "đủ 12 tháng": (r) => r.json("months").length === 12,
  });
}
