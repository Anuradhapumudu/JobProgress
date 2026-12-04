import { useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  Clock3,
  Gauge,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Wrench,
  CircleCheck,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ServiceImageViewer } from "@/components/service-image-viewer";
import {
  calculateJobProgress,
  type ServiceJob,
  type ServiceTask,
  type TaskStatus,
} from "@/lib/service-progress";
import { type WorkrooTheme } from "@/lib/theme";

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  "in-progress": "In progress",
  done: "Completed",
};

function statusTone(statusId: number | undefined): "done" | "in-progress" | "pending" {
  if (statusId === 6 || statusId === 103) return "done";
  if (statusId === 1 || statusId === 2) return "pending";
  return "in-progress";
}

function dateLabel(value: string, includeTime = true) {
  if (!value) return "Not confirmed";
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value) ? value.replace(" ", "T") : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : { year: "numeric" }),
  }).format(date);
}

function Status({ status }: { status: TaskStatus }) {
  return (
    <span className={`status-badge status-${status}`}>
      {status === "done" ? <Check size={12} /> : <span className="status-dot" />}
      {statusLabels[status]}
    </span>
  );
}

export function ServiceProgressScreen({
  job,
  completedNotice = false,
  loading,
  error,
  refreshing,
  onRefresh,
  theme,
  logoSrc,
  onToggleTheme,
  blurred = false,
}: {
  job: ServiceJob | null;
  completedNotice?: boolean;
  loading: boolean;
  error: string | null;
  refreshing: boolean;
  onRefresh?: (() => void) | undefined;
  theme: WorkrooTheme;
  logoSrc: string;
  onToggleTheme: () => void;
  blurred?: boolean;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set(
        job?.tasks.filter((task) => task.status === "in-progress").map((task) => task.id) ?? [],
      ),
  );
  const [viewer, setViewer] = useState<{ task: ServiceTask; index: number } | null>(null);
  const tasks = job?.tasks ?? [];
  const completed = tasks.filter((task) => task.status === "done").length;
  const overallPercent = job ? calculateJobProgress(job) : 0;
  const jobTone = statusTone(job?.statusId);
  const allExpanded = tasks.length > 0 && tasks.every((task) => expanded.has(task.id));
  function toggle(id: string) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  return (
    <div className="service-app">
      <header className="site-header">
        <div className="header-inner">
          <a href="/" aria-label="Workroo home">
            <img className="brand-logo" src={logoSrc} alt="Workroo" />
          </a>
          <span className="header-divider" />
          <span className="header-title">Service progress</span>
          <div className="header-right">
            <span className="header-security">
              <ShieldCheck size={15} />
              <span>Private service link</span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="theme-toggle"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
          </div>
        </div>
      </header>
      <main className={blurred ? "page-container page-blurred" : "page-container"}>
        <div className="page-breadcrumb">
          <span>Workroo</span>
          <span>/</span>
          <span>Service progress</span>
        </div>
        <div className="page-heading">
          <div>
            <div className="eyebrow">A LITTLE CARE. A LOT OF CONFIDENCE.</div>
            <h1>Your service, at a glance.</h1>
            <p>
              {job
                ? `Hi ${job.customerName.split(" ")[0]}, your vehicle is in good hands.`
                : completedNotice
                  ? "Your vehicle service has been completed."
                  : "Your vehicle’s service details, straight from the workshop."}
            </p>
          </div>
          {job?.code && (
            <div className="job-reference">
              <span>JOB REFERENCE</span>
              <code>{job.code}</code>
            </div>
          )}
        </div>
        {loading ? (
          <div className="loading-state" aria-label="Loading service details">
            {[1, 2, 3, 4].map((n) => (
              <div className="loading-block" key={n} />
            ))}
          </div>
        ) : completedNotice ? (
          <section className="service-completed" aria-label="Service completed">
            <div className="service-completed-header">
              <div className="service-completed-icon">
                <CircleCheck size={28} />
              </div>
              <div>
                <span className="status-badge status-done">
                  <Check size={12} />
                  Completed
                </span>
                <h2>Your vehicle service is complete</h2>
              </div>
            </div>
            <p>
              All service work for this job has been completed and live progress tracking is now
              closed. Thank you for choosing Workroo — please contact your workshop if you need any
              further details.
            </p>
            <div className="overall-progress-track-wrap">
              <div className="overall-progress-labels">
                <span className="overall-progress-percent" style={{ left: "92%" }}>
                  100%
                </span>
              </div>
              <div
                className="overall-progress-track"
                role="progressbar"
                aria-valuenow={100}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall service progress"
              >
                <div className="overall-progress-fill completed" style={{ width: "100%" }} />
              </div>
            </div>
          </section>
        ) : error || !job ? (
          <div className="service-error" role="alert">
            <AlertCircle />
            <h2>Unable to load your service</h2>
            <p>{error || "Please open the service link sent by your workshop."}</p>
            {onRefresh && (
              <Button onClick={onRefresh}>
                <RefreshCw />
                Try again
              </Button>
            )}
          </div>
        ) : (
          <>
            <section className="vehicle-summary" aria-label="Customer and vehicle">
              <div className="vehicle-icon">
                <CarFront size={31} strokeWidth={1.5} />
              </div>
              <div className="vehicle-identity">
                <span className="eyebrow">YOUR VEHICLE</span>
                <h2>
                  {[job.vehicle.make, job.vehicle.model].filter(Boolean).join(" ") ||
                    "Unknown Vehicle"}
                  <span>{job.vehicle.year}</span>
                </h2>
                <div className="vehicle-meta">
                  <span className="registration">{job.vehicle.registration || "—"}</span>
                  {job.vehicle.color && (
                    <>
                      <span className="meta-dot">·</span>
                      <span>{job.vehicle.color}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="customer-identity">
                <span className="eyebrow">VEHICLE OWNER</span>
                <strong>{job.customerName}</strong>
                <span>
                  <ShieldCheck size={13} />
                  Secure & confidential
                </span>
              </div>
            </section>
            <section className="progress-section" aria-label="Overall Progress">
              <div className="section-top">
                <div>
                  <h2 className="overall-progress-title">
                    <Activity size={17} />
                    <span>Overall Progress</span>
                  </h2>
                  <p>
                    {tasks.length > 0
                      ? `${completed} of ${tasks.length} service tasks completed`
                      : "Your vehicle is checked in with the workshop."}
                  </p>
                </div>
                <span className={`status-badge status-${jobTone}`}>
                  {jobTone === "done" ? <Check size={12} /> : <span className="status-dot" />}
                  {job.statusLabel}
                </span>
              </div>
              <div className="overall-progress-track-wrap">
                <div className="overall-progress-labels">
                  <span
                    className="overall-progress-percent"
                    style={{ left: `${Math.min(overallPercent, 92)}%` }}
                  >
                    {overallPercent}%
                  </span>
                </div>
                <div
                  className="overall-progress-track"
                  role="progressbar"
                  aria-valuenow={overallPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Overall service progress"
                >
                  <div className="overall-progress-fill" style={{ width: `${overallPercent}%` }} />
                </div>
              </div>
            </section>
            <div className="service-columns">
              <section className="tasks-section">
                <div className="tasks-heading">
                  <div>
                    <h2>
                      Service tasks <span>{tasks.length.toString().padStart(2, "0")}</span>
                    </h2>
                    <p>
                      {completed} of {tasks.length} tasks completed
                    </p>
                  </div>
                  {tasks.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExpanded(allExpanded ? new Set() : new Set(tasks.map((task) => task.id)))
                      }
                    >
                      {allExpanded ? "Collapse all" : "Expand all"}
                      <ChevronDown className={allExpanded ? "rotated" : ""} />
                    </Button>
                  )}
                </div>
                <div className="task-list">
                  {tasks.length === 0 && (
                    <div className="empty-tasks">
                      <Wrench />
                      <p>No tasks available for this job.</p>
                    </div>
                  )}
                  {tasks.map((task, index) => {
                    const isOpen = expanded.has(task.id);
                    const photos = task.notes.flatMap((note) => note.images);
                    return (
                      <article className={`task-card task-${task.status}`} key={task.id}>
                        <Button
                          variant="ghost"
                          className="task-trigger"
                          aria-expanded={isOpen}
                          aria-controls={`updates-${task.id}`}
                          onClick={() => toggle(task.id)}
                        >
                          <span className="task-symbol">
                            {task.status === "done" ? (
                              <Check size={17} />
                            ) : task.status === "in-progress" ? (
                              <Wrench size={17} />
                            ) : (
                              <Clock3 size={17} />
                            )}
                          </span>
                          <span className="task-name">
                            <span className="task-number">
                              TASK {(index + 1).toString().padStart(2, "0")}
                            </span>
                            <strong>{task.title}</strong>
                            {task.description && (
                              <span className="task-description">{task.description}</span>
                            )}
                          </span>
                          <span className="task-side">
                            <Status status={task.status} />
                            <ChevronDown className={isOpen ? "rotated" : ""} size={17} />
                          </span>
                        </Button>
                        {isOpen && (
                          <div className="task-updates" id={`updates-${task.id}`}>
                            <div className="updates-title">
                              <span>TECHNICIAN UPDATES</span>
                              <span>
                                {task.notes.length} {task.notes.length === 1 ? "update" : "updates"}
                              </span>
                            </div>
                            {task.notes.length === 0 ? (
                              <p className="no-updates">No updates yet for this task.</p>
                            ) : (
                              task.notes.map((note) => (
                                <div className="update-entry" key={note.id}>
                                  <span className="update-node" />
                                  <div className="update-meta">
                                    <strong>{note.author || "Workshop team"}</strong>
                                    <time>{dateLabel(note.timestamp)}</time>
                                  </div>
                                  <p>{note.text || "Service update added."}</p>
                                  {note.images.length > 0 && (
                                    <div className="update-photos">
                                      {note.images.map((image) => (
                                        <Button
                                          variant="ghost"
                                          className="photo-button"
                                          key={image.id}
                                          aria-label={`View ${image.caption || task.title} photo`}
                                          onClick={() =>
                                            setViewer({ task, index: photos.indexOf(image) })
                                          }
                                        >
                                          <img
                                            src={image.thumbnailUrl}
                                            alt={image.caption || task.title}
                                            loading="lazy"
                                          />
                                          <span>
                                            <ArrowUpRight size={14} />
                                          </span>
                                        </Button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
                <div className="tasks-footnote">
                  <ShieldCheck size={14} />
                  <span>Updates from the people working on your vehicle.</span>
                </div>
              </section>
              <aside className="details-sidebar">
                <section>
                  <div className="aside-heading">
                    <CalendarDays size={17} />
                    <h2>Service details</h2>
                  </div>
                  <dl className="service-details">
                    <div>
                      <dt>Service requested</dt>
                      <dd>{job.description || "—"}</dd>
                    </div>
                    {job.note && (
                      <div>
                        <dt>Additional notes</dt>
                        <dd>{job.note}</dd>
                      </div>
                    )}
                    <div>
                      <dt>
                        <ArrowDownToLine size={14} />
                        Drop-off
                      </dt>
                      <dd>{dateLabel(job.dropOff)}</dd>
                    </div>
                    <div>
                      <dt>
                        <CarFront size={14} />
                        Estimated collection
                      </dt>
                      <dd>{dateLabel(job.pickUp)}</dd>
                    </div>
                    <div>
                      <dt>
                        <Gauge size={14} />
                        Odometer
                      </dt>
                      <dd>
                        {job.odometer
                          ? `${Number.isNaN(Number(job.odometer)) ? job.odometer : Number(job.odometer).toLocaleString()} km`
                          : "—"}
                      </dd>
                    </div>
                    {job.vehicle.vin && (
                      <div>
                        <dt>VIN</dt>
                        <dd className="vin">{job.vehicle.vin}</dd>
                      </div>
                    )}
                  </dl>
                </section>
                <section className="technician-section">
                  <div className="aside-heading">
                    <Wrench size={17} />
                    <h2>Your technician</h2>
                  </div>
                  <div className="technician-profile">
                    <div className="technician-avatar">
                      {job.mechanic.name
                        .split(" ")
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                    <div>
                      <strong>{job.mechanic.name}</strong>
                      <span>Assigned technician</span>
                    </div>
                    {job.mechanic.name !== "Unassigned" && (
                      <CircleCheck size={17} className="technician-check" />
                    )}
                  </div>
                </section>
                <div className="collection-note">
                  <Clock3 size={18} />
                  <p>We’ll let you know when your vehicle is ready to collect.</p>
                </div>
              </aside>
            </div>
            <footer className="page-footer">
              <span>
                <span className="live-dot" />
                Service progress tracking
              </span>
              <div>
                <span>
                  {job.updatedAt
                    ? `Last updated ${dateLabel(job.updatedAt)}`
                    : "Waiting for the next workshop update"}
                </span>
                {onRefresh && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Refresh service progress"
                    title="Refresh service progress"
                    onClick={onRefresh}
                    disabled={refreshing}
                  >
                    <RefreshCw className={refreshing ? "spinning" : ""} size={14} />
                  </Button>
                )}
              </div>
              <span className="powered-by">
                Powered by <img src={logoSrc} alt="Workroo" />
              </span>
            </footer>
          </>
        )}
      </main>
      {viewer && (
        <ServiceImageViewer
          task={viewer.task}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}
