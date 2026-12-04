import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("App mode routing", () => {
  it("shows a missing code error when no code parameter is provided", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText("Unable to load your service")).toBeInTheDocument();
    });
    expect(screen.getByText("Missing required URL parameter (code)")).toBeInTheDocument();
  });

  it("loads and renders live job progress when code is provided", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          jobId: 16134,
          jobCode: "JOB-16134",
          status: { id: 2, code: "Created" },
          customer: { firstName: "Pubudu", lastName: "Wasantha" },
          vehicle: { vehicleNumber: "1111111", make: { name: "Jeacoo" }, model: { name: "J7" } },
          taskList: [],
        }),
      }),
    );

    window.history.replaceState({}, "", "/?code=TEST123&account=hallam_stage");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("JOB-16134")).toBeInTheDocument();
    });
    expect(screen.getByText("Pubudu Wasantha")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
  });

  it("shows a friendly completed card when the API returns jobId -9999", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ jobId: -9999, jobCode: null }),
      }),
    );

    window.history.replaceState({}, "", "/?code=DONE123&account=hallam_stage");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Your vehicle service is complete")).toBeInTheDocument();
    });
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load your service")).not.toBeInTheDocument();
  });

  it("renders the review overlay when review=yes is present without code", async () => {
    window.history.replaceState({}, "", "/?review=yes");
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByText("Invalid review link: missing required parameters."),
      ).toBeInTheDocument();
    });
  });

  it("renders the booking wizard when mode=booking and slug are provided", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          tradingName: "Workroo Auto Care",
          timeOpen: "08:00:00",
          timeClose: "17:00:00",
          bookingSlotDurationMinutes: 30,
          bookingMaxAdvanceDays: 14,
        }),
      }),
    );

    window.history.replaceState({}, "", "/?mode=booking&slug=workroo-auto");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Workroo Auto Care")).toBeInTheDocument();
    });
    expect(screen.getByText("Choose a Time")).toBeInTheDocument();
  });
});
