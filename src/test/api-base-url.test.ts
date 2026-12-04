import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_API_BASE_URL, getApiBaseUrl } from "@/lib/workroo-api";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("API base URL selection", () => {
  it("ignores an arbitrary remote api query override", () => {
    vi.stubEnv("DEV", true);
    vi.stubGlobal("window", {
      location: { search: "?api=https%3A%2F%2Fattacker.example%2Fcollect" },
    });

    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);
  });

  it("uses Netlify same-origin proxy when hosted on *.netlify.app", () => {
    vi.stubGlobal("window", {
      location: { hostname: "jobprogress-workroo.netlify.app", search: "" },
    });

    expect(getApiBaseUrl("infineit_demo")).toBe("/proxy/dev");
    expect(getApiBaseUrl("hallam_stage")).toBe("/proxy/dev");
  });
});
