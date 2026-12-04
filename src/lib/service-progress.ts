import { getApiBaseUrl } from "@/lib/workroo-api";

export class CompletedJobError extends Error {
  constructor() {
    super("This vehicle service has been completed.");
    this.name = "CompletedJobError";
  }
}

export type AppMode = "progress" | "review" | "booking" | "history";
export type TaskStatus = "pending" | "in-progress" | "done";
export type ServiceImage = { id: string; thumbnailUrl: string; url: string; caption: string };
export type ServiceNote = {
  id: string;
  text: string;
  timestamp: string;
  author: string;
  images: ServiceImage[];
};
export type ServiceTask = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  statusId?: number | undefined;
  notes: ServiceNote[];
};
export type ServiceJob = {
  id: string;
  jobId?: number | undefined;
  customerId?: number | undefined;
  code: string;
  customerName: string;
  vehicle: {
    registration: string;
    make: string;
    model: string;
    year: string;
    color: string;
    vin: string;
  };
  description: string;
  note: string;
  dropOff: string;
  pickUp: string;
  odometer: string;
  statusId?: number | undefined;
  statusLabel: string;
  mechanic: { name: string };
  updatedAt: string;
  tasks: ServiceTask[];
};

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  typeof value === "object" && value !== null ? (value as RecordValue) : {};
const text = (value: unknown, fallback = ""): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : fallback;
const numberOrUndefined = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const label = (value: unknown): string => text(record(value)["name"] || value);

export function jobStatusLabel(statusId: number | null | undefined, fallbackCode?: string): string {
  switch (Number(statusId)) {
    case 1:
      return "Draft";
    case 2:
      return "To Do";
    case 3:
      return "In Progress";
    case 4:
      return "In Review";
    case 5:
      return "Invoice Pending";
    case 6:
      return "Completed";
    case 7:
      return "Archived";
    default:
      return (fallbackCode || "").trim() || "In Progress";
  }
}

/**
 * Computes the overall job percentage using Workroo_Admin_Core's exact
 * `progressDisplay()` formula from job-view.component.ts.
 */
export function calculateJobProgress(job: ServiceJob): number {
  const status = job.statusId;
  const tasks = job.tasks;

  if (status === 1) return 5;
  if (status === 2) return 10;
  if (status === 3) {
    const taskWeight = tasks.length > 0 ? 60 / tasks.length : 60;
    let intermediate = 0;
    for (const task of tasks) {
      if (task.statusId === 2 || task.status === "in-progress") {
        intermediate += taskWeight / 2;
      } else if (task.statusId === 4 || task.status === "done") {
        intermediate += taskWeight;
      }
    }
    return Math.round(20 + intermediate);
  }
  if (status === 4) return 80;
  if (status === 5) return 90;
  if (status === 6) return 100;
  if (status === 101) return 20;
  if (status === 102) {
    const taskWeight = tasks.length > 0 ? 60 / tasks.length : 60;
    let intermediate = 0;
    for (const task of tasks) {
      if (task.statusId === 6 || task.status === "in-progress") {
        intermediate += taskWeight / 2;
      } else if (task.statusId === 7 || task.status === "done") {
        intermediate += taskWeight;
      }
    }
    return Math.round(20 + intermediate);
  }
  if (status === 103) return 100;

  if (tasks.length === 0) return 10;
  const taskWeight = 60 / tasks.length;
  let intermediate = 0;
  for (const task of tasks) {
    if (task.status === "in-progress") intermediate += taskWeight / 2;
    else if (task.status === "done") intermediate += taskWeight;
  }
  return Math.round(20 + intermediate);
}

export function normalizeStatus(value: unknown): TaskStatus {
  const statusRecord = record(value);
  const statusId = numberOrUndefined(statusRecord["id"]);
  const status = text(statusRecord["code"] || value)
    .toLowerCase()
    .trim();
  if (status === "done" || status === "completed" || statusId === 4 || statusId === 7) {
    return "done";
  }
  if (status === "in-progress" || status === "in progress" || statusId === 2 || statusId === 6) {
    return "in-progress";
  }
  return "pending";
}

export function normalizeJob(payload: unknown, code: string): ServiceJob {
  const root = record(payload);
  const job = record(root["data"] || root["job"] || root);
  if (Object.keys(job).length === 0) {
    throw new Error("The workshop returned an empty service record.");
  }
  const details = record(job["data"]);
  const field = (key: string) => job[key] ?? details[key];
  const vehicle = record(job["vehicle"]);
  const customer = record(job["customer"]);
  const statusRecord = record(job["status"]);
  const rawTasks = list(details["taskList"] || job["taskList"] || job["tasks"]);
  const firstTaskMechanic = rawTasks
    .map((item) => record(record(item)["mechanic"]))
    .find((item) => Object.keys(item).length > 0);
  const mechanic = record(job["mechanic"] || job["reviewer"] || firstTaskMechanic);
  const mechanicName =
    text(mechanic["name"]) ||
    [text(mechanic["firstName"]), text(mechanic["lastName"])].filter(Boolean).join(" ");

  const normalizedTasks: ServiceTask[] = rawTasks.map((value, index) => {
    const task = record(value);
    const taskStatusRecord = record(task["status"]);
    return {
      id: text(task["jobTaskId"] || task["id"], `task-${index}`),
      title: text(task["taskDescription"], `Task ${index + 1}`),
      description: text(task["note"]),
      status: normalizeStatus(task["status"]),
      statusId: numberOrUndefined(taskStatusRecord["id"]),
      notes: list(task["noteList"]).map((value, noteIndex) => {
        const note = record(value);
        const author = record(note["user"]);
        return {
          id: text(note["id"], `note-${noteIndex}`),
          text: text(note["text"]),
          timestamp: text(note["dateTime"]),
          author: [text(author["firstName"]), text(author["lastName"])].filter(Boolean).join(" "),
          images: list(note["imageList"])
            .map((value, imageIndex) => {
              const image = record(value);
              const url = text(image["big"] || image["medium"] || image["image"] || image["small"]);
              return {
                id: text(image["id"], `image-${imageIndex}`),
                url,
                thumbnailUrl: text(image["small"], url),
                caption: text(image["caption"]),
              };
            })
            .filter((image) => Boolean(image.url)),
        };
      }),
    };
  });

  const rawJobId = job["jobId"];
  const rawCustomerId = customer["customerId"] ?? job["customerId"];
  const statusId = numberOrUndefined(statusRecord["id"]);
  const statusCode = text(
    statusRecord["code"] || (typeof job["status"] === "string" ? job["status"] : ""),
  );

  return {
    id: text(job["jobId"] ?? job["id"], code),
    jobId: typeof rawJobId === "number" ? rawJobId : undefined,
    customerId: typeof rawCustomerId === "number" ? rawCustomerId : undefined,
    code: text(job["jobCode"] || job["job_code"] || job["code"] || job["reference"], code),
    customerName:
      [text(customer["firstName"]), text(customer["lastName"])].filter(Boolean).join(" ") ||
      text(job["customerName"], "Unknown Customer"),
    vehicle: {
      registration: text(vehicle["vehicleNumber"] || vehicle["vehicle_number"]),
      make: label(vehicle["make"]) || text(vehicle["makeName"]),
      model: label(vehicle["model"]) || text(vehicle["modelName"]),
      year: text(vehicle["year"]),
      color: text(vehicle["color"]),
      vin: text(vehicle["vin"]),
    },
    description: text(field("jobDescription")),
    note: text(field("note")),
    dropOff: text(field("dropOffTime")),
    pickUp: text(field("pickUpTime")),
    odometer: text(field("odoMeter")),
    statusId,
    statusLabel: jobStatusLabel(statusId, statusCode),
    mechanic: {
      name: mechanicName || "Unassigned",
    },
    updatedAt: text(job["updatedAt"] || job["lastUpdated"]),
    tasks: normalizedTasks,
  };
}

export function trackingParams(search: string) {
  const params = new URLSearchParams(search);
  return {
    code: (params.get("code") || "").trim(),
    tenant: (params.get("account") || params.get("tenant") || "").trim(),
  };
}

export function appRouteParams(search: string) {
  const params = new URLSearchParams(search);
  const rawMode = (params.get("review") === "yes" ? "review" : params.get("mode") || "")
    .toLowerCase()
    .trim();
  const mode: AppMode =
    rawMode === "review"
      ? "review"
      : rawMode === "booking"
        ? "booking"
        : rawMode === "history"
          ? "history"
          : "progress";
  return {
    code: (params.get("code") || "").trim(),
    token: (params.get("token") || "").trim(),
    tenant: (params.get("account") || params.get("tenant") || "").trim(),
    mode,
    slug: (params.get("slug") || "").trim(),
    jobId: (params.get("jobId") || "").trim(),
    name: (params.get("name") || "").trim(),
  };
}

const retryStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);
export async function fetchServiceJob(
  code: string,
  tenant: string,
  signal?: AbortSignal,
): Promise<ServiceJob> {
  if (!code) throw new Error("Missing required URL parameter (code)");
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(
      `${getApiBaseUrl(tenant)}/jobs/noAuth/${encodeURIComponent(code)}`,
      {
        cache: "no-store",
        headers: { accept: "application/json", ...(tenant ? { "x-tenant": tenant } : {}) },
        ...(signal ? { signal } : {}),
      },
    );
    if (response.ok) {
      const payload = await response.json().catch(() => null);
      if (
        !payload ||
        (typeof payload === "object" && "jobId" in payload && payload.jobId === -9999)
      ) {
        if (
          payload &&
          typeof payload === "object" &&
          "jobId" in payload &&
          payload.jobId === -9999
        ) {
          throw new CompletedJobError();
        }
        throw new Error(
          "This service link could not be found. Please check the link sent by your workshop.",
        );
      }
      return normalizeJob(payload, code);
    }
    if (attempt === 0 && retryStatuses.has(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }
    throw new Error(
      response.status === 404
        ? "This service link could not be found. Please check the link sent by your workshop."
        : `Your service details are unavailable right now (${response.status}). Please try again.`,
    );
  }
  throw new Error("Unable to load service details.");
}
