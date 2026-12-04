export const DEFAULT_API_BASE_URL =
  "https://workroo-dev-env-api.23jh68hqd51w4.ap-southeast-2.cs.amazonlightsail.com/api/v0.1";
export const STAGING_API_BASE_URL =
  "https://workroo-dev-env-api.23jh68hqd51w4.ap-southeast-2.cs.amazonlightsail.com/api/v0.1";
export const LOCAL_API_BASE_URL = "http://localhost:8090/api/v0.1";
export const RECAPTCHA_SITE_KEY = "6Lerf8gtAAAAACc2F009iBhd6YpfXkukphB4oXC9";

export function getApiBaseUrl(tenant = ""): string {
  const envBase = import.meta.env?.["VITE_API_BASE_URL"] as string | undefined;
  const isDevelopment = import.meta.env.DEV;
  let apiOverride = "";

  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("api")?.trim() || "";
    const resolvedTenant = (tenant || params.get("account") || params.get("tenant") || "").trim();

    if (isDevelopment && raw === "staging") apiOverride = STAGING_API_BASE_URL;
    else if (isDevelopment && raw === "local") apiOverride = LOCAL_API_BASE_URL;
    else if (isDevelopment && raw) {
      try {
        const parsed = new URL(raw);
        if (["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)) {
          apiOverride = raw;
        }
      } catch {
        // Ignore malformed or untrusted query-string API overrides.
      }
    }
    if (!apiOverride && !envBase && window.location?.hostname?.endsWith(".netlify.app")) {
      return "/proxy/dev";
    }

    if (!apiOverride && !envBase && resolvedTenant.endsWith("_stage")) {
      apiOverride = STAGING_API_BASE_URL;
    }
  } else if (!envBase && tenant.endsWith("_stage")) {
    apiOverride = STAGING_API_BASE_URL;
  }

  return (apiOverride || envBase || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
}

export function getBookingApiBaseUrl(tenant = ""): string {
  const base = getApiBaseUrl(tenant);
  if (base.startsWith("/proxy/")) {
    return `${DEFAULT_API_BASE_URL.replace(/\/+$/, "")}/booking`;
  }
  return `${base}/booking`;
}

export type ReviewConfig = {
  googleReviewUrl?: string;
  facebookReviewUrl?: string;
};

export type SubmitReviewPayload = {
  customerId: number;
  customerFeedback: string;
  starRating: number;
  metaInfo: string;
};

export type BookingConfig = {
  tradingName?: string;
  workshopName?: string;
  workshopCode?: string;
  tenantName?: string;
  timeOpen: string;
  timeClose: string;
  bookingSlotDurationMinutes: number;
  bookingMaxAdvanceDays: number;
};

export type SavedVehicle = {
  vehicleId: number | string;
  rego: string;
  make?: string;
  model?: string;
  year?: number | string;
};

export type BookingRequestPayload = {
  customerName: string;
  email: string;
  contactNumber: string;
  vehicleRego: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear?: number | undefined;
  serviceNameSnapshot: string;
  notes: string;
  requestedDate: string;
  requestedTime: string;
};

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

function tenantHeaders(tenant: string): Record<string, string> {
  return tenant ? { "x-tenant": tenant } : {};
}

export async function fetchReviewConfig(
  jobId: string,
  code: string,
  tenant: string,
): Promise<ReviewConfig> {
  const response = await fetch(
    `${getApiBaseUrl(tenant)}/jobs/review-config/${encodeURIComponent(jobId)}/noAuth/${encodeURIComponent(code)}`,
    {
      method: "GET",
      headers: { accept: "application/json", ...tenantHeaders(tenant) },
    },
  );
  if (!response.ok) {
    const body = (await response.text()).trim();
    throw new Error(`API error ${response.status}: ${body || "Failed to load review config"}`);
  }
  return (await response.json()) as ReviewConfig;
}

export async function submitJobReview(
  jobId: string,
  code: string,
  payload: SubmitReviewPayload,
  tenant: string,
): Promise<void> {
  const response = await fetch(
    `${getApiBaseUrl(tenant)}/jobs/${encodeURIComponent(jobId)}/review/noAuth/${encodeURIComponent(code)}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...tenantHeaders(tenant),
      },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    const body = (await response.text()).trim();
    if (response.status === 403) {
      throw new Error("FORBIDDEN: Invalid or expired review link.");
    }
    throw new Error(`API error ${response.status}: ${body || "Failed to submit review"}`);
  }
}

export async function trackExternalReview(
  jobId: string,
  code: string,
  type: "Google" | "Facebook",
  tenant: string,
): Promise<void> {
  try {
    await fetch(
      `${getApiBaseUrl(tenant)}/jobs/${encodeURIComponent(jobId)}/review/external/noAuth/${encodeURIComponent(code)}`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
          ...tenantHeaders(tenant),
        },
        body: JSON.stringify({ type }),
      },
    );
  } catch {
    // External tracking failures must not block opening the review link.
  }
}

export async function fetchBookingConfig(slug: string): Promise<BookingConfig> {
  const response = await fetch(`${getBookingApiBaseUrl()}/${encodeURIComponent(slug)}`, {
    method: "GET",
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Failed to load booking config: ${response.statusText}`);
  }
  return (await response.json()) as BookingConfig;
}

export function executeRecaptcha(action: string): Promise<string> {
  return new Promise((resolve) => {
    const grecaptcha = window.grecaptcha;
    if (!grecaptcha) {
      resolve("");
      return;
    }
    grecaptcha.ready(() => {
      grecaptcha.execute(RECAPTCHA_SITE_KEY, { action }).then(resolve, () => resolve(""));
    });
  });
}

export async function lookupBookingCustomer(
  slug: string,
  email: string,
  contactNumber: string,
  recaptchaToken: string,
): Promise<{ found: boolean }> {
  const response = await fetch(`${getBookingApiBaseUrl()}/${encodeURIComponent(slug)}/lookup`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email, contactNumber, recaptchaToken }),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "Security check failed. Please refresh and try again."
        : "Lookup failed. Please try again.",
    );
  }
  return (await response.json()) as { found: boolean };
}

export async function sendBookingOtp(
  slug: string,
  email: string,
  contactNumber: string,
  channel: "EMAIL" | "SMS",
): Promise<void> {
  const response = await fetch(`${getBookingApiBaseUrl()}/${encodeURIComponent(slug)}/otp/send`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email, contactNumber, channel }),
  });
  if (!response.ok) {
    const body = (await response.text()).trim();
    throw new Error(body || "Failed to send verification code.");
  }
}

export async function verifyBookingOtp(
  slug: string,
  email: string,
  contactNumber: string,
  otp: string,
): Promise<{ vehicles: SavedVehicle[] }> {
  const response = await fetch(`${getBookingApiBaseUrl()}/${encodeURIComponent(slug)}/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email, contactNumber, otp }),
  });
  if (!response.ok) {
    const body = (await response.text()).trim();
    throw new Error(body || "Invalid or expired verification code.");
  }
  return (await response.json()) as { vehicles: SavedVehicle[] };
}

export async function submitBookingRequest(
  slug: string,
  payload: BookingRequestPayload,
): Promise<unknown> {
  const response = await fetch(`${getBookingApiBaseUrl()}/${encodeURIComponent(slug)}/request`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Too many requests. Please try again later."
        : `Failed to submit booking: ${response.statusText}`,
    );
  }
  return response.json();
}
