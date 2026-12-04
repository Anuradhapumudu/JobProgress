import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CarFront,
  Check,
  Clock3,
  Download,
  Gauge,
  Moon,
  Package,
  Printer,
  Sun,
  Wrench,
} from "lucide-react";
import { ServiceImageViewer } from "@/components/service-image-viewer";
import { Button } from "@/components/ui/button";
import type { PublicJobHistory } from "@/lib/job-history";
import type { ServiceTask } from "@/lib/service-progress";
import type { WorkrooTheme } from "@/lib/theme";

type JobHistoryScreenProps = {
  history: PublicJobHistory | null;
  loading: boolean;
  error: string | null;
  theme: WorkrooTheme;
  logoSrc: string;
  onToggleTheme: () => void;
};

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatMinutes(minutes: number | null | undefined) {
  if (minutes == null || minutes <= 0) return "0m";
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function JobHistoryScreen({
  history,
  loading,
  error,
  theme,
  logoSrc,
  onToggleTheme,
}: JobHistoryScreenProps) {
  const [viewerTask, setViewerTask] = useState<ServiceTask | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const created = !meta;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    const prevContent = meta.content;
    meta.content = "noindex, nofollow";
    return () => {
      if (created && meta?.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta) {
        meta.content = prevContent;
      }
    };
  }, []);

  const openPhoto = (
    images: { thumbUrl: string; fullUrl: string }[],
    startIdx: number,
    caption: string,
  ) => {
    setViewerTask({
      id: "history-photo",
      title: caption,
      description: caption,
      status: "done",
      notes: [
        {
          id: "0",
          text: caption,
          timestamp: "",
          author: "",
          images: images.map((img, i) => ({
            id: `${i}`,
            thumbnailUrl: img.thumbUrl || img.fullUrl,
            url: img.fullUrl || img.thumbUrl,
            caption,
          })),
        },
      ],
    });
    setViewerIndex(startIdx);
  };

  const title = history?.template?.title || "Job History Record";
  const workshopName = history?.workshop?.name || "Workroo Workshop";
  const vehicle = history?.vehicle;
  const vehicleTitle = vehicle
    ? [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")
    : "";
  const pdfHref = safeHttpUrl(history?.pdfUrl);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logoSrc} alt={workshopName} className="h-7 w-auto object-contain" />
            <span className="hidden truncate text-xs font-medium text-muted-foreground sm:inline-block">
              {title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {pdfHref && (
              <a
                href={pdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
              >
                <Download size={14} />
                <span>Download PDF</span>
              </a>
            )}
            {history && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="h-9 gap-1.5 text-xs"
              >
                <Printer size={14} />
                <span className="hidden sm:inline">Print</span>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Toggle theme"
              onClick={onToggleTheme}
              className="h-9 w-9"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        {loading && (
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-300/60 bg-red-50/70 p-6 text-center dark:border-red-900/50 dark:bg-red-950/30">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-500" />
            <h1 className="text-base font-semibold">Job History Unavailable</h1>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          </div>
        )}

        {!loading && !error && history && (
          <div className="space-y-5">
            {/* 14-Day Expiry Notice Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200 print:hidden">
              <div className="flex items-center gap-2">
                <Clock3 size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  This online link and PDF download expire after 14 days
                  {history.expiresAt ? ` (${formatDateTime(history.expiresAt)})` : ""}. Download the
                  PDF to keep a permanent copy.
                </span>
              </div>
            </div>

            {/* Hero Summary Card */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {title}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight">{history.jobCode}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {workshopName}
                    {history.workshop?.abn ? ` • ABN ${history.workshop.abn}` : ""}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check size={12} />
                    {history.statusDescription || history.statusCode || "Recorded"}
                  </span>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {history.overallProgressPercent}% complete
                  </p>
                </div>
              </div>

              {history.template?.headerText && (
                <div className="mt-4 rounded-xl border-l-4 border-primary bg-background px-3.5 py-2.5 text-sm">
                  {history.template.headerText}
                </div>
              )}

              {history.jobDescription && (
                <p className="mt-4 text-sm leading-relaxed text-foreground">
                  {history.jobDescription}
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays size={14} className="shrink-0 text-foreground/70" />
                  <div>
                    <div className="font-medium text-foreground">Drop-off</div>
                    <div>{formatDateTime(history.dropOffTime)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays size={14} className="shrink-0 text-foreground/70" />
                  <div>
                    <div className="font-medium text-foreground">Pick-up</div>
                    <div>{formatDateTime(history.pickUpTime)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock3 size={14} className="shrink-0 text-foreground/70" />
                  <div>
                    <div className="font-medium text-foreground">Worked Time</div>
                    <div>{formatMinutes(history.totalDurationMinutes)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Gauge size={14} className="shrink-0 text-foreground/70" />
                  <div>
                    <div className="font-medium text-foreground">Odometer</div>
                    <div>{history.odometer != null ? `${history.odometer} km` : "—"}</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Vehicle Card */}
            {vehicle && (
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <CarFront size={16} className="text-primary" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">Vehicle</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {vehicle.registration && (
                    <span className="rounded-md bg-foreground px-2.5 py-0.5 text-xs font-bold tracking-wider text-background">
                      {vehicle.registration}
                    </span>
                  )}
                  <span className="text-sm font-semibold">{vehicleTitle || "Vehicle Details"}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                  {vehicle.color && (
                    <div>
                      <span className="font-medium text-foreground">Color:</span> {vehicle.color}
                    </div>
                  )}
                  {vehicle.body && (
                    <div>
                      <span className="font-medium text-foreground">Body:</span> {vehicle.body}
                    </div>
                  )}
                  {vehicle.transmission && (
                    <div>
                      <span className="font-medium text-foreground">Transmission:</span>{" "}
                      {vehicle.transmission}
                    </div>
                  )}
                  {vehicle.vin && (
                    <div className="col-span-2 truncate">
                      <span className="font-medium text-foreground">VIN:</span> {vehicle.vin}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Parts & Kits */}
            {history.partsGroups && history.partsGroups.length > 0 && (
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <Package size={16} className="text-primary" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">
                    Parts &amp; Kits
                  </h2>
                </div>
                <div className="space-y-3">
                  {history.partsGroups.map((group, gi) => (
                    <div key={gi} className="overflow-hidden rounded-xl border border-border">
                      <div className="flex items-center justify-between bg-background px-3.5 py-2 text-xs font-semibold">
                        <span>{group.name}</span>
                        <span className="text-muted-foreground">
                          {group.consumed ? "Used" : "Allocated"}
                        </span>
                      </div>
                      <div className="divide-y divide-border">
                        {group.items.map((item, ii) => (
                          <div
                            key={ii}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <div className="font-medium">{item.name}</div>
                              {item.stockNumber && (
                                <div className="text-muted-foreground">{item.stockNumber}</div>
                              )}
                            </div>
                            <div className="text-right tabular-nums text-muted-foreground">
                              {item.consumed
                                ? `Used: ${item.usedQuantity ?? 0}`
                                : `Allocated: ${item.allocatedQuantity ?? 0}`}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Tasks & Work Notes */}
            {history.tasks && history.tasks.length > 0 && (
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <Wrench size={16} className="text-primary" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">
                    Tasks &amp; Work Performed
                  </h2>
                </div>
                <div className="space-y-3">
                  {history.tasks.map((task) => (
                    <article key={task.position} className="rounded-xl border border-border p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold">{task.description}</h3>
                        <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                          {task.statusDescription || task.statusCode || "Task"}
                        </span>
                      </div>
                      {(task.assignedMechanic || task.workDurationMinutes != null) && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[
                            task.assignedMechanic ? `Technician: ${task.assignedMechanic}` : "",
                            task.workDurationMinutes != null
                              ? `Worked: ${formatMinutes(task.workDurationMinutes)}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      )}
                      {task.notes && task.notes.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-border pt-2.5">
                          {task.notes.map((note, ni) => (
                            <div key={ni} className="rounded-lg bg-background p-2.5 text-xs">
                              <div className="text-[11px] text-muted-foreground">
                                {[note.author, formatDateTime(note.dateTime)]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </div>
                              {note.text && <p className="mt-1 whitespace-pre-line">{note.text}</p>}
                              {note.images && note.images.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {note.images.map((img, pi) => (
                                    <button
                                      key={pi}
                                      type="button"
                                      onClick={() =>
                                        openPhoto(note.images, pi, note.text || task.description)
                                      }
                                      className="h-16 w-16 overflow-hidden rounded-lg border border-border"
                                    >
                                      <img
                                        src={img.thumbUrl || img.fullUrl}
                                        alt={`Work photo ${pi + 1}`}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Footer */}
            <footer className="pb-6 text-center text-xs text-muted-foreground">
              <p>
                {history.template?.footerText || "Workroo Job History"} • Generated{" "}
                {formatDateTime(history.generatedAt)}
              </p>
              {history.expiresAt && (
                <p className="mt-1">
                  This online link expires in 14 days ({formatDateTime(history.expiresAt)})
                </p>
              )}
            </footer>
          </div>
        )}
      </main>

      {viewerTask && (
        <ServiceImageViewer
          task={viewerTask}
          initialIndex={viewerIndex}
          onClose={() => setViewerTask(null)}
        />
      )}
    </div>
  );
}
