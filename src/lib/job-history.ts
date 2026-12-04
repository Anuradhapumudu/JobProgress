import { getApiBaseUrl } from "@/lib/workroo-api";

export type HistoryImage = {
  thumbUrl: string;
  fullUrl: string;
};

export type HistoryNote = {
  author: string | null;
  dateTime: string | null;
  text: string | null;
  images: HistoryImage[];
};

export type HistoryPartItem = {
  name: string;
  stockNumber: string | null;
  allocatedQuantity: number | null;
  usedQuantity: number | null;
  consumed: boolean;
};

export type HistoryPartGroup = {
  name: string;
  bundleType: string | null;
  consumed: boolean;
  items: HistoryPartItem[];
};

export type HistoryTask = {
  position: number;
  description: string;
  statusCode: string | null;
  statusDescription: string | null;
  assignedMechanic: string | null;
  estimatedEffortHours: number | null;
  workDurationMinutes: number | null;
  blockDurationMinutes: number | null;
  totalDurationMinutes: number | null;
  notes: HistoryNote[];
};

export type PublicJobHistory = {
  jobCode: string;
  jobTypeLabel: string | null;
  statusCode: string | null;
  statusDescription: string | null;
  jobDescription: string | null;
  dropOffTime: string | null;
  pickUpTime: string | null;
  odometer: number | null;
  estimatedEffortHours: number | null;
  totalDurationMinutes: number | null;
  overallProgressPercent: number;
  workshop: {
    name: string | null;
    abn: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    logoUrl: string | null;
  } | null;
  customerFirstName: string | null;
  vehicle: {
    registration: string | null;
    make: string | null;
    model: string | null;
    year: number | null;
    color: string | null;
    body: string | null;
    transmission: string | null;
    driveType: string | null;
    vin: string | null;
  } | null;
  partsGroups: HistoryPartGroup[];
  tasks: HistoryTask[];
  jobNotes: HistoryNote[];
  template: {
    title: string | null;
    headerText: string | null;
    footerText: string | null;
    primaryColor: string | null;
    showVehicleDetails: boolean;
    showParts: boolean;
    showTaskNotes: boolean;
    showPhotos: boolean;
  } | null;
  pdfUrl: string | null;
  generatedAt: string | null;
  expiresAt: string | null;
};

export async function fetchPublicJobHistory(
  token: string,
  tenant: string,
  signal?: AbortSignal,
): Promise<PublicJobHistory> {
  if (!token) {
    throw new Error("Missing share token in the URL.");
  }
  const response = await fetch(
    `${getApiBaseUrl(tenant)}/jobs/public/job-history/${encodeURIComponent(token)}`,
    {
      cache: "no-store",
      headers: {
        accept: "application/json",
        ...(tenant ? { "x-tenant": tenant } : {}),
      },
      ...(signal ? { signal } : {}),
    },
  );
  if (response.ok) {
    return (await response.json()) as PublicJobHistory;
  }
  if (response.status === 410) {
    throw new Error("This job history link has expired or been revoked by the workshop.");
  }
  if (response.status === 404) {
    throw new Error(
      "This job history link could not be found. Please check the link sent by your workshop.",
    );
  }
  throw new Error(`Unable to load job history right now (${response.status}).`);
}
