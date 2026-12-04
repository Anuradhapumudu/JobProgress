import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle, ExternalLink, Loader2, MessageSquare, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchServiceJob, type ServiceJob } from "@/lib/service-progress";
import {
  fetchReviewConfig,
  submitJobReview,
  trackExternalReview,
  type ReviewConfig,
} from "@/lib/workroo-api";

type ReviewScreenState = "loading" | "error" | "form" | "submitted";

const ratingLabels = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"] as const;

export function ReviewOverlay({ code, tenant }: { code: string; tenant: string }) {
  const [screen, setScreen] = useState<ReviewScreenState>("loading");
  const [job, setJob] = useState<ServiceJob | null>(null);
  const [reviewConfig, setReviewConfig] = useState<ReviewConfig | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isForbidden, setIsForbidden] = useState(false);

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [ratingRequiredError, setRatingRequiredError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!code) {
      setIsForbidden(false);
      setErrorMessage("Invalid review link: missing required parameters.");
      setScreen("error");
      return;
    }

    let active = true;
    (async () => {
      try {
        setScreen("loading");
        setIsForbidden(false);
        setErrorMessage("");
        setReviewConfig(null);
        const loadedJob = await fetchServiceJob(code, tenant);
        if (!active) return;
        setJob(loadedJob);

        const resolvedJobId = loadedJob.jobId ?? loadedJob.id;
        if (resolvedJobId) {
          try {
            const config = await fetchReviewConfig(String(resolvedJobId), code, tenant);
            if (active) setReviewConfig(config);
          } catch {
            // Review config is optional; form still works without external URLs.
          }
        }
        if (active) setScreen("form");
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("403") || message.includes("FORBIDDEN")) {
          setIsForbidden(true);
        }
        setErrorMessage(message);
        setScreen("error");
      }
    })();

    return () => {
      active = false;
    };
  }, [code, tenant]);

  const handleSubmit = useCallback(async () => {
    if (rating === 0) {
      setRatingRequiredError(true);
      return;
    }
    setRatingRequiredError(false);
    setSubmitError("");
    setSubmitting(true);

    try {
      const resolvedJobId = job?.jobId ?? job?.id ?? 0;
      const resolvedCustomerId = job?.customerId ?? 0;
      await submitJobReview(
        String(resolvedJobId),
        code,
        {
          customerId: resolvedCustomerId,
          customerFeedback: feedback,
          starRating: rating,
          metaInfo: "Submitted from customer review page",
        },
        tenant,
      );
      setScreen("submitted");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("FORBIDDEN")) {
        setIsForbidden(true);
        setErrorMessage("This review link is invalid or has already been used.");
        setScreen("error");
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }, [rating, feedback, code, tenant, job]);

  const handleExternalShare = useCallback(
    async (type: "Google" | "Facebook", rawUrl: string) => {
      const resolvedJobId = job?.jobId ?? job?.id ?? 0;
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        return;
      }
      if (parsedUrl.protocol !== "https:") return;
      if (
        type === "Facebook" &&
        parsedUrl.hostname !== "facebook.com" &&
        !parsedUrl.hostname.endsWith(".facebook.com")
      )
        return;
      let targetUrl = parsedUrl.toString();
      if (type === "Facebook") {
        const path = parsedUrl.pathname.replace(/\/$/, "");
        if (!path.toLowerCase().endsWith("/reviews")) parsedUrl.pathname = `${path}/reviews/`;
        targetUrl = parsedUrl.toString();
      }
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      if (feedback.trim()) {
        try {
          await navigator.clipboard.writeText(feedback);
        } catch {
          // Clipboard permission may be unavailable in some browsers.
        }
      }
      await trackExternalReview(String(resolvedJobId), code, type, tenant);
    },
    [job, code, tenant, feedback],
  );

  const activeRating = hoverRating || rating;
  const vehicleLabel = job
    ? [job.vehicle.registration, [job.vehicle.make, job.vehicle.model].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(" — ")
    : "";

  return (
    <div className="review-backdrop" role="dialog" aria-modal="true" aria-label="Service review">
      <div className="review-container">
        {screen === "loading" && (
          <div className="review-card review-state-card">
            <Loader2 className="review-spinner spinning" size={36} />
            <p className="review-state-text">Loading your review page…</p>
          </div>
        )}

        {screen === "error" && (
          <div className="review-card review-state-card review-error-card">
            <div className="review-error-icon">
              <AlertCircle size={32} />
            </div>
            <h2>{isForbidden ? "Invalid Review Link" : "Unable to Load Page"}</h2>
            <p>
              {isForbidden
                ? errorMessage ||
                  "This review link is invalid, expired, or has already been used. Please contact the workshop if you believe this is an error."
                : errorMessage}
            </p>
          </div>
        )}

        {screen === "form" && job && (
          <div className="review-card">
            <div className="review-hero">
              <div className="review-hero-tag">
                <MessageSquare size={16} />
                <span>We Value Your Feedback</span>
              </div>
              <h1>Please provide your review of our service.</h1>
              <p>Your feedback helps us improve our service and grow our business.</p>
            </div>

            <div className="review-customer-bar">
              <strong>{job.customerName}</strong>
              {vehicleLabel && <span>{vehicleLabel}</span>}
            </div>

            <div className="review-body">
              <div className="review-field">
                <label className="review-label">
                  Overall Rating <span className="required-mark">*</span>
                </label>
                <div className="star-row" role="group" aria-label="Overall rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      id={`star-btn-${value}`}
                      type="button"
                      className="star-btn"
                      aria-label={`Rate ${value} star${value > 1 ? "s" : ""}`}
                      onClick={() => {
                        setRating(value);
                        setRatingRequiredError(false);
                      }}
                      onMouseEnter={() => setHoverRating(value)}
                      onMouseLeave={() => setHoverRating(0)}
                    >
                      <Star
                        size={36}
                        className={value <= activeRating ? "star-icon active" : "star-icon"}
                      />
                    </button>
                  ))}
                  {activeRating > 0 && (
                    <span className="star-label">{ratingLabels[activeRating]}</span>
                  )}
                </div>
                {ratingRequiredError && (
                  <p className="review-inline-error">
                    <AlertCircle size={15} />
                    <span>Please select a star rating before submitting.</span>
                  </p>
                )}
              </div>

              <div className="review-field">
                <label htmlFor="review-feedback" className="review-label">
                  Additional Comments <span className="optional-mark">(optional)</span>
                </label>
                <textarea
                  id="review-feedback"
                  rows={4}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Tell us about your experience with our team, quality of work, or anything else you'd like to share…"
                  className="review-textarea"
                />
              </div>

              {submitError && (
                <p className="review-inline-error">
                  <AlertCircle size={15} />
                  <span>{submitError}</span>
                </p>
              )}

              <Button
                id="review-submit-btn"
                type="button"
                className="review-submit-btn"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="spinning" />
                    <span>Submitting…</span>
                  </>
                ) : (
                  "Submit Review"
                )}
              </Button>
            </div>
          </div>
        )}

        {screen === "submitted" && (
          <div className="review-card">
            <div className="review-success-hero">
              <div className="review-success-icon">
                <CheckCircle size={36} />
              </div>
              <h2>Thank You!</h2>
              <p>Your review has been submitted successfully.</p>
            </div>

            <div className="review-body">
              <p className="review-share-intro">
                Please support our business by sharing your review on Google or Facebook.
              </p>

              <div className="star-row star-row-centered">
                {[1, 2, 3, 4, 5].map((value) => (
                  <Star
                    key={value}
                    size={26}
                    className={value <= rating ? "star-icon active" : "star-icon"}
                  />
                ))}
              </div>

              {feedback.trim() && (
                <blockquote className="review-quote">“{feedback.trim()}”</blockquote>
              )}

              {(reviewConfig?.googleReviewUrl || reviewConfig?.facebookReviewUrl) && (
                <div className="review-external-section">
                  <p className="review-external-heading">
                    Would you like to share your experience publicly?
                    {feedback.trim() && (
                      <span>
                        (We will automatically copy your text to your clipboard so you can just hit
                        &quot;Paste&quot;!)
                      </span>
                    )}
                  </p>

                  {reviewConfig.googleReviewUrl && (
                    <Button
                      id="google-review-btn"
                      type="button"
                      variant="outline"
                      className="external-review-btn"
                      onClick={() =>
                        void handleExternalShare("Google", reviewConfig.googleReviewUrl!)
                      }
                    >
                      <svg className="social-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Post Review on Google</span>
                      <ExternalLink size={16} />
                    </Button>
                  )}

                  {reviewConfig.facebookReviewUrl && (
                    <Button
                      id="facebook-review-btn"
                      type="button"
                      className="external-review-btn external-review-facebook"
                      onClick={() =>
                        void handleExternalShare("Facebook", reviewConfig.facebookReviewUrl!)
                      }
                    >
                      <svg
                        className="social-icon"
                        viewBox="0 0 24 24"
                        fill="white"
                        aria-hidden="true"
                      >
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                      <span>Post Review on Facebook</span>
                      <ExternalLink size={16} />
                    </Button>
                  )}
                </div>
              )}

              <p className="review-footer-note">
                We appreciate you taking the time to share your feedback.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
