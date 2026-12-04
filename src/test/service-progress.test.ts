import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appRouteParams,
  calculateJobProgress,
  CompletedJobError,
  fetchServiceJob,
  normalizeJob,
  normalizeStatus,
  trackingParams,
} from "@/lib/service-progress";
import { DEFAULT_API_BASE_URL, getApiBaseUrl, STAGING_API_BASE_URL } from "@/lib/workroo-api";

afterEach(() => vi.unstubAllGlobals());

describe("Service progress rules", () => {
  it("computes Workroo_Admin_Core Overall Progress percentages across statuses", () => {
    const base = normalizeJob(
      {
        status: { id: 2, code: "Created" },
        taskList: [
          { jobTaskId: 1, taskDescription: "A", status: { id: 1, code: "New" } },
          { jobTaskId: 2, taskDescription: "B", status: { id: 1, code: "New" } },
        ],
      },
      "J1",
    );
    expect(calculateJobProgress(base)).toBe(10);

    const inProgress = normalizeJob(
      {
        status: { id: 3, code: "In Progress" },
        taskList: [
          { jobTaskId: 1, taskDescription: "A", status: { id: 4, code: "Done" } },
          { jobTaskId: 2, taskDescription: "B", status: { id: 2, code: "In Progress" } },
        ],
      },
      "J2",
    );
    expect(calculateJobProgress(inProgress)).toBe(65);

    const invoicePending = normalizeJob({ status: { id: 5, code: "Invoice Pending" } }, "J3");
    expect(calculateJobProgress(invoicePending)).toBe(90);
  });

  it("keeps pending tasks pending even when they contain images", () => {
    const job = normalizeJob(
      {
        taskList: [
          {
            status: { code: "pending" },
            noteList: [{ imageList: [{ small: "small.jpg", big: "big.jpg" }] }],
          },
        ],
      },
      "A1",
    );
    expect(job.tasks[0]?.status).toBe("pending");
    expect(job.tasks[0]?.notes[0]?.images[0]?.url).toBe("big.jpg");
  });

  it("omits mechanic personal phone and email from normalized public job data", () => {
    const job = normalizeJob(
      {
        reviewer: {
          firstName: "Jane",
          lastName: "Doe",
          phone: "0400000000",
          email: "jane@example.com",
        },
      },
      "A2",
    );
    expect(job.mechanic).toEqual({ name: "Jane Doe" });
    expect("phone" in job.mechanic).toBe(false);
    expect("email" in job.mechanic).toBe(false);
  });

  it("supports both account and tenant links", () => {
    expect(trackingParams("?code=JOB-123&account=workshop-a")).toEqual({
      code: "JOB-123",
      tenant: "workshop-a",
    });
    expect(trackingParams("?code=JOB-123&tenant=workshop-b")).toEqual({
      code: "JOB-123",
      tenant: "workshop-b",
    });
  });

  it("normalizes legacy task status labels", () => {
    expect(normalizeStatus("in progress")).toBe("in-progress");
    expect(normalizeStatus("completed")).toBe("done");
  });

  it("routes _stage tenants to the staging API and sends code + x-tenant", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ code: "A/B", status: { id: 3, code: "In Progress" } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(getApiBaseUrl("hallam_stage")).toBe(STAGING_API_BASE_URL);
    expect((await fetchServiceJob("A/B", "workshop-a")).statusLabel).toBe("In Progress");
    expect(fetchMock).toHaveBeenCalledWith(
      `${DEFAULT_API_BASE_URL}/jobs/noAuth/A%2FB`,
      expect.objectContaining({
        headers: { accept: "application/json", "x-tenant": "workshop-a" },
      }),
    );
  });

  it("parses progress, review, and booking modes from query parameters", () => {
    expect(appRouteParams("?code=WR-1&review=yes").mode).toBe("review");
    expect(appRouteParams("?code=WR-1&mode=review").mode).toBe("review");
    expect(appRouteParams("?mode=booking&slug=demo-shop")).toMatchObject({
      mode: "booking",
      slug: "demo-shop",
    });
    expect(appRouteParams("?code=WR-1").mode).toBe("progress");
  });

  it("throws CompletedJobError when the backend returns jobId -9999", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ jobId: -9999 }),
      }),
    );

    await expect(fetchServiceJob("DONE", "hallam_stage")).rejects.toBeInstanceOf(CompletedJobError);
  });
});
