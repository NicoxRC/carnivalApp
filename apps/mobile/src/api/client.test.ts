import { parseSchedule } from "@onde/core/api/schedule";

import { ApiError, apiUrl, getApi } from "@/api/client";

const BASE = "https://api.example.test";

function answer(status: number, body: unknown) {
  jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

afterEach(() => jest.restoreAllMocks());

describe("apiUrl", () => {
  it("joins the base and the path", () => {
    expect(apiUrl("/api/state", BASE)).toBe(`${BASE}/api/state`);
    expect(apiUrl("api/state", BASE)).toBe(`${BASE}/api/state`);
  });

  it("fails without a base", () => {
    expect(() => apiUrl("/api/state", null)).toThrow("EXPO_PUBLIC_API_URL");
  });
});

describe("getApi", () => {
  it("gives the backend's message when it answers an error", async () => {
    answer(404, { error: "No existe." });
    await expect(getApi("/api/schedule", parseSchedule)).rejects.toEqual(new ApiError(404, "No existe."));
  });

  it("rejects an answer with the wrong shape", async () => {
    answer(200, { nothing: true });
    await expect(getApi("/api/schedule", parseSchedule)).rejects.toThrow("Invalid API response");
  });
});
