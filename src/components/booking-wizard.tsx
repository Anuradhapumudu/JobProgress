import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CarFront,
  Check,
  CheckCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Mail,
  Moon,
  Phone,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildTimeSlots, isValidEmail } from "@/lib/booking-utils";
import { type WorkrooTheme } from "@/lib/theme";
import {
  executeRecaptcha,
  fetchBookingConfig,
  lookupBookingCustomer,
  sendBookingOtp,
  submitBookingRequest,
  verifyBookingOtp,
  type BookingConfig,
  type SavedVehicle,
} from "@/lib/workroo-api";

type ToastState = { message: string; type: "error" | "success" } | null;

const bookingSteps = [
  { num: 1, title: "Date & Time" },
  { num: 2, title: "Your Details" },
  { num: 3, title: "Verify" },
  { num: 4, title: "Vehicle" },
] as const;

function maskEmail(email: string) {
  return email.replace(/(.{2})(.*)(@.*)/, (_, start: string, middle: string, domain: string) => {
    return start + middle.replace(/./g, "*") + domain;
  });
}

function maskPhone(phone: string) {
  return phone.replace(/^(.{3})(.*)(.{2})$/, (_, start: string, middle: string, end: string) => {
    return start + middle.replace(/./g, "*") + end;
  });
}

function formatSlotTime(value: string) {
  if (!value) return "";
  const [hours = "0", minutes = "0"] = value.split(":");
  const date = new Date();
  date.setHours(Number.parseInt(hours, 10), Number.parseInt(minutes, 10), 0, 0);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatBookingHeading(config: BookingConfig, slug: string) {
  if (config.tradingName) return config.tradingName;
  if (config.workshopName) return config.workshopName;
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function OtpVerificationStep({
  slug,
  email,
  contactNumber,
  cooldownUntil,
  onOtpSent,
  onVerified,
  onError,
}: {
  slug: string;
  email: string;
  contactNumber: string;
  cooldownUntil: number;
  onOtpSent: (cooldownUntil: number) => void;
  onVerified: (vehicles: SavedVehicle[]) => void;
  onError: (message: string) => void;
}) {
  const [channel, setChannel] = useState<"EMAIL" | "SMS">("EMAIL");
  const [codeSent, setCodeSent] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(() =>
    Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000)),
  );
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const updateCooldown = () =>
      setCooldown(Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000)));
    updateCooldown();
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(updateCooldown, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const handleSendOtp = async () => {
    if (cooldown > 0 || sending) return;
    setSending(true);
    try {
      await sendBookingOtp(slug, email, contactNumber, channel);
      setCodeSent(true);
      setDigits(Array(6).fill(""));
      const nextCooldownUntil = Date.now() + 120_000;
      onOtpSent(nextCooldownUntil);
      setCooldown(120);
      window.setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to send code. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(""));
      inputRefs.current[5]?.focus();
    }
    event.preventDefault();
  };

  const handleVerify = async () => {
    const otp = digits.join("");
    if (otp.length < 6) {
      onError("Please enter all 6 digits of your verification code.");
      return;
    }
    setVerifying(true);
    try {
      const response = await verifyBookingOtp(slug, email, contactNumber, otp);
      onVerified(response.vehicles ?? []);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Invalid code. Please try again.");
      setDigits(Array(6).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const maskedEmail = maskEmail(email);
  const maskedPhone = maskPhone(contactNumber);

  return (
    <div className="booking-step-content">
      <div className="booking-step-header">
        <div className="booking-step-icon">
          <ShieldCheck size={22} />
        </div>
        <div>
          <h3>Verify Your Identity</h3>
          <p>A one-time code confirms this is really you</p>
        </div>
      </div>

      {codeSent ? (
        <div className="otp-panel">
          <div className="booking-banner booking-banner-success">
            <CheckCircle2 size={18} />
            <span>
              Code sent via{" "}
              {channel === "EMAIL" ? `email to ${maskedEmail}` : `SMS to ${maskedPhone}`}
            </span>
          </div>

          <label className="booking-field-label">Enter 6-digit code</label>
          <div className="otp-input-row" onPaste={handlePaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => {
                  inputRefs.current[index] = element;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(event) => handleDigitChange(index, event.target.value)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                className={digit ? "otp-box filled" : "otp-box"}
                aria-label={`Verification digit ${index + 1}`}
              />
            ))}
          </div>

          <div className="otp-actions-row">
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={cooldown > 0 || sending}
              className="otp-link-btn"
            >
              <RotateCcw size={15} />
              <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCodeSent(false);
                setDigits(Array(6).fill(""));
              }}
              className="otp-change-btn"
            >
              Change method
            </button>
          </div>

          <Button
            type="button"
            className="booking-primary-btn booking-full-btn"
            disabled={verifying || digits.join("").length < 6}
            onClick={() => void handleVerify()}
          >
            {verifying ? (
              <>
                <Loader2 size={18} className="spinning" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <ShieldCheck size={18} />
                <span>Verify &amp; Continue</span>
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="otp-panel">
          <p className="otp-intro">Choose how to receive your verification code:</p>
          <div className="otp-channel-grid">
            <button
              type="button"
              onClick={() => setChannel("EMAIL")}
              className={channel === "EMAIL" ? "otp-channel-card active" : "otp-channel-card"}
            >
              <Mail size={22} />
              <strong>Email</strong>
              <span>{maskedEmail}</span>
            </button>

            <button
              type="button"
              onClick={() => setChannel("SMS")}
              className={channel === "SMS" ? "otp-channel-card active" : "otp-channel-card"}
            >
              <Phone size={22} />
              <strong>SMS</strong>
              <span>{maskedPhone}</span>
            </button>
          </div>

          <Button
            type="button"
            className="booking-primary-btn booking-full-btn"
            disabled={sending || cooldown > 0}
            onClick={() => void handleSendOtp()}
          >
            {sending ? (
              <>
                <Loader2 size={18} className="spinning" />
                <span>Sending Code...</span>
              </>
            ) : (
              <>
                <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Send Verification Code"}</span>
                <ArrowRight size={18} />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

export function BookingWizard({
  slug,
  theme,
  logoSrc,
  onToggleTheme,
}: {
  slug: string;
  theme: WorkrooTheme;
  logoSrc: string;
  onToggleTheme: () => void;
}) {
  const [config, setConfig] = useState<BookingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1);

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());

  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const emailInputRef = useRef<HTMLInputElement>(null);
  const lookupRequestId = useRef(0);

  const [lookingUp, setLookingUp] = useState(false);
  const [lookupDone, setLookupDone] = useState(false);
  const [profileFound, setProfileFound] = useState(false);
  const [verified, setVerified] = useState(false);
  const [otpCooldownUntil, setOtpCooldownUntil] = useState(0);

  const [savedVehicles, setSavedVehicles] = useState<SavedVehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | string | null>(null);
  const [addingNewVehicle, setAddingNewVehicle] = useState(false);

  const [rego, setRego] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [serviceRequired, setServiceRequired] = useState("");
  const [notes, setNotes] = useState("");

  const [toast, setToast] = useState<ToastState>(null);

  const showToast = (message: string, type: "error" | "success" = "error") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 5000);
  };

  const resetVerifiedCustomer = () => {
    lookupRequestId.current += 1;
    setLookingUp(false);
    setLookupDone(false);
    setProfileFound(false);
    setVerified(false);
    setSavedVehicles([]);
    setSelectedVehicleId(null);
    setAddingNewVehicle(false);
  };

  useEffect(() => {
    if (!slug) {
      setConfigError("Missing workshop booking link parameter (slug).");
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setConfigError(null);
    fetchBookingConfig(slug)
      .then((loaded) => {
        if (!active) return;
        setConfig(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setConfigError(
          err instanceof Error ? err.message : "Workshop not found or booking is disabled.",
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleLookup = async (emailValue = email, phoneValue = contactNumber) => {
    if (!emailValue.trim() || !phoneValue.trim()) return false;
    const requestId = ++lookupRequestId.current;
    setLookingUp(true);
    try {
      const token = await executeRecaptcha("customer_lookup");
      const result = await lookupBookingCustomer(slug, emailValue.trim(), phoneValue.trim(), token);
      if (requestId !== lookupRequestId.current) return false;
      setProfileFound(Boolean(result.found));
    } catch {
      if (requestId !== lookupRequestId.current) return false;
      setProfileFound(false);
    } finally {
      if (requestId === lookupRequestId.current) {
        setLookingUp(false);
        setLookupDone(true);
      }
    }
    return true;
  };

  const handleNextStep = async () => {
    if (step === 1 && (!selectedDate || !selectedTime)) {
      showToast("Please select a date and time to continue.");
      return;
    }
    if (step === 2) {
      const nameValue = customerName.trim();
      const emailValue = email.trim();
      const phoneValue = contactNumber.trim();
      if (!nameValue || !emailValue || !phoneValue) {
        showToast("Please fill in all required personal details.");
        return;
      }
      if (!isValidEmail(emailValue)) {
        showToast("Please enter a valid email address.");
        emailInputRef.current?.focus();
        return;
      }
      setCustomerName(nameValue);
      setEmail(emailValue);
      setContactNumber(phoneValue);
      if (!lookupDone) {
        const lookupCurrent = await handleLookup(emailValue, phoneValue);
        if (!lookupCurrent) return;
      }
    }
    if (step === 3 && !verified) {
      showToast("Please verify your identity before continuing.");
      return;
    }
    setStep((current) => Math.min(4, current + 1));
  };

  const resolveVehicleDetails = () => {
    if (!addingNewVehicle && selectedVehicleId !== null) {
      const chosen = savedVehicles.find((vehicle) => vehicle.vehicleId === selectedVehicleId);
      return {
        rego: chosen?.rego || "",
        make: chosen?.make || "",
        model: chosen?.model || "",
        year: chosen?.year !== undefined ? String(chosen.year) : "",
      };
    }
    return { rego, make, model, year };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const vehicle = resolveVehicleDetails();
    const nameValue = customerName.trim();
    const emailValue = email.trim();
    const phoneValue = contactNumber.trim();
    const regoValue = vehicle.rego.trim();
    const serviceValue = serviceRequired.trim();
    if (
      selectedDate &&
      config &&
      !buildTimeSlots(selectedDate, config).some((slot) => slot.value === selectedTime)
    ) {
      showToast("That time is no longer available. Please choose another slot.");
      setSelectedTime("");
      setStep(1);
      return;
    }
    if (
      !selectedDate ||
      !selectedTime ||
      !nameValue ||
      !emailValue ||
      !phoneValue ||
      !regoValue ||
      !serviceValue
    ) {
      showToast("Please fill in all required fields.");
      return;
    }
    if (!isValidEmail(emailValue)) {
      showToast("Please enter a valid email address.");
      return;
    }
    if (!verified) {
      showToast("Please verify your identity before submitting.");
      return;
    }

    setSubmitting(true);
    const requestedDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;

    try {
      await submitBookingRequest(slug, {
        customerName: nameValue,
        email: emailValue,
        contactNumber: phoneValue,
        vehicleRego: regoValue,
        vehicleMake: vehicle.make.trim(),
        vehicleModel: vehicle.model.trim(),
        vehicleYear: vehicle.year ? Number.parseInt(vehicle.year, 10) : undefined,
        serviceNameSnapshot: serviceValue,
        notes: notes.trim(),
        requestedDate,
        requestedTime: selectedTime,
      });
      setSubmitted(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to submit booking");
    } finally {
      setSubmitting(false);
    }
  };

  const availableSlots = selectedDate && config ? buildTimeSlots(selectedDate, config) : [];

  const renderCalendar = () => {
    if (!config) return null;
    const currentYear = calendarMonth.getFullYear();
    const currentMonth = calendarMonth.getMonth();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstWeekday = new Date(currentYear, currentMonth, 1).getDay();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + (config.bookingMaxAdvanceDays || 30));

    const cells: ReactNode[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(<div key={`empty-${i}`} className="calendar-empty" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(currentYear, currentMonth, day);
      const disabled = cellDate < today || cellDate > maxDate;
      const isSelected = selectedDate?.toDateString() === cellDate.toDateString();

      cells.push(
        <button
          key={`day-${day}`}
          type="button"
          disabled={disabled}
          onClick={() => {
            setSelectedDate(cellDate);
            setSelectedTime("");
          }}
          className={`calendar-day ${disabled ? "disabled" : ""} ${isSelected ? "selected" : ""}`}
        >
          {day}
        </button>,
      );
    }

    return (
      <div className="booking-calendar">
        <div className="calendar-header">
          <button
            type="button"
            aria-label="Previous month"
            className="calendar-nav-btn"
            onClick={() => setCalendarMonth(new Date(currentYear, currentMonth - 1, 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <span>{calendarMonth.toLocaleString("default", { month: "long", year: "numeric" })}</span>
          <button
            type="button"
            aria-label="Next month"
            className="calendar-nav-btn"
            onClick={() => setCalendarMonth(new Date(currentYear, currentMonth + 1, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="calendar-weekdays">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((weekday) => (
            <div key={weekday}>{weekday}</div>
          ))}
        </div>

        <div className="calendar-grid">{cells}</div>
      </div>
    );
  };

  return (
    <div className="service-app">
      <header className="site-header">
        <div className="header-inner">
          <a href="/" aria-label="Workroo home">
            <img className="brand-logo" src={logoSrc} alt="Workroo" />
          </a>
          <span className="header-divider" />
          <span className="header-title">Service booking</span>
          <div className="header-right">
            <span className="header-security">
              <ShieldCheck size={15} />
              <span>Secure booking</span>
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

      <main className="booking-main">
        {loading ? (
          <div className="booking-center-card">
            <Loader2 size={36} className="review-spinner spinning" />
            <p className="booking-loading-text">Preparing booking form...</p>
          </div>
        ) : configError || !config ? (
          <div className="booking-center-card">
            <div className="review-error-icon">
              <ShieldCheck size={32} />
            </div>
            <h2>Unavailable</h2>
            <p>{configError}</p>
          </div>
        ) : submitted ? (
          <div className="booking-center-card">
            <div className="booking-success-icon">
              <CheckCircle size={40} />
            </div>
            <h2>Request Sent!</h2>
            <p>
              Thank you! We&apos;ve received your request for{" "}
              <strong>{selectedDate?.toDateString()}</strong> at{" "}
              <strong>{formatSlotTime(selectedTime)}</strong>. We will contact you shortly to
              confirm.
            </p>
            <Button
              type="button"
              className="booking-primary-btn booking-full-btn"
              onClick={() => window.location.reload()}
            >
              Submit another request
            </Button>
          </div>
        ) : (
          <div className="booking-shell">
            <div className="booking-title-block">
              <div className="eyebrow">ONLINE APPOINTMENT</div>
              <h1>{formatBookingHeading(config, slug)}</h1>
              <p>Book your next service appointment in just a few clicks.</p>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} className="booking-card">
              <div className="booking-stepper-bar">
                <div className="booking-stepper">
                  <div className="booking-stepper-track" />
                  <div
                    className="booking-stepper-fill"
                    style={{ width: `${((step - 1) / 3) * 100}%` }}
                  />
                  {bookingSteps.map((item) => {
                    const isDone = step > item.num;
                    const isCurrent = step === item.num;
                    return (
                      <div key={item.num} className="booking-step-node">
                        <div
                          className={`booking-step-circle ${isDone ? "done" : isCurrent ? "current" : ""}`}
                        >
                          {isDone ? <Check size={16} /> : item.num}
                        </div>
                        <span className={`booking-step-label ${step >= item.num ? "active" : ""}`}>
                          {item.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="booking-card-body">
                {step === 1 && (
                  <div className="booking-step-content">
                    <div className="booking-step-header">
                      <div className="booking-step-icon">
                        <Calendar size={22} />
                      </div>
                      <div>
                        <h3>Choose a Time</h3>
                        <p>Select your preferred date and time</p>
                      </div>
                    </div>

                    <div className="booking-time-grid">
                      <div>{renderCalendar()}</div>
                      <div className="booking-slots-col">
                        <label className="booking-field-label">Available Slots</label>
                        {selectedDate ? (
                          <div className="booking-slots-panel">
                            <div className="booking-slots-grid">
                              {availableSlots.length > 0 ? (
                                availableSlots.map((slot) => (
                                  <button
                                    key={slot.value}
                                    type="button"
                                    onClick={() => setSelectedTime(slot.value)}
                                    className={
                                      selectedTime === slot.value
                                        ? "booking-slot-btn selected"
                                        : "booking-slot-btn"
                                    }
                                  >
                                    {selectedTime === slot.value && <Check size={14} />}
                                    <span>{slot.label}</span>
                                  </button>
                                ))
                              ) : (
                                <p className="booking-slots-empty">
                                  No time slots remain for this date. Please choose another day.
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="booking-slots-empty">
                            <Clock size={24} />
                            <p>Select a date to view available time slots.</p>
                          </div>
                        )}

                        {selectedDate && selectedTime && (
                          <div className="booking-banner booking-banner-info">
                            <CheckCircle size={18} />
                            <div>
                              <strong>Selected Appointment</strong>
                              <p>
                                {selectedDate.toLocaleDateString("en-US", {
                                  weekday: "long",
                                  month: "long",
                                  day: "numeric",
                                })}{" "}
                                at {formatSlotTime(selectedTime)}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="booking-step-content">
                    <div className="booking-step-header">
                      <div className="booking-step-icon">
                        <User size={22} />
                      </div>
                      <div>
                        <h3>Your Details</h3>
                        <p>How can we reach you?</p>
                      </div>
                    </div>

                    <div className="booking-form-grid">
                      <div className="booking-span-2">
                        <label htmlFor="booking-name" className="booking-field-label">
                          Full Name <span className="required-mark">*</span>
                        </label>
                        <div className="booking-input-wrap">
                          <User size={18} className="booking-input-icon" />
                          <input
                            id="booking-name"
                            type="text"
                            required
                            value={customerName}
                            onChange={(event) => setCustomerName(event.target.value)}
                            className="booking-input has-icon"
                            placeholder="John Doe"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="booking-email" className="booking-field-label">
                          Email <span className="required-mark">*</span>
                        </label>
                        <div className="booking-input-wrap">
                          <Mail size={18} className="booking-input-icon" />
                          <input
                            id="booking-email"
                            ref={emailInputRef}
                            type="email"
                            required
                            value={email}
                            onChange={(event) => {
                              setEmail(event.target.value);
                              resetVerifiedCustomer();
                            }}
                            className="booking-input has-icon"
                            placeholder="you@example.com"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="booking-phone" className="booking-field-label">
                          Phone <span className="required-mark">*</span>
                        </label>
                        <div className="booking-input-wrap">
                          <Phone size={18} className="booking-input-icon" />
                          <input
                            id="booking-phone"
                            type="tel"
                            required
                            value={contactNumber}
                            onChange={(event) => {
                              setContactNumber(event.target.value);
                              resetVerifiedCustomer();
                            }}
                            className="booking-input has-icon"
                            placeholder="0400 000 000"
                          />
                        </div>
                      </div>
                    </div>

                    {lookingUp && (
                      <div className="booking-banner booking-banner-info">
                        <Loader2 size={18} className="spinning" />
                        <span>Checking for existing profile...</span>
                      </div>
                    )}

                    {lookupDone && profileFound && (
                      <div className="booking-banner booking-banner-success">
                        <Star size={18} />
                        <span>
                          Welcome back! We found your profile with {savedVehicles.length} saved
                          vehicle{savedVehicles.length !== 1 ? "s" : ""}. You can select one on the
                          next step.
                        </span>
                      </div>
                    )}

                    {lookupDone && !profileFound && (
                      <div className="booking-banner booking-banner-neutral">
                        <User size={18} />
                        <span>
                          No existing profile found. You&apos;ll be able to add your vehicle details
                          on the next step.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && !verified && (
                  <OtpVerificationStep
                    slug={slug}
                    email={email}
                    contactNumber={contactNumber}
                    cooldownUntil={otpCooldownUntil}
                    onOtpSent={setOtpCooldownUntil}
                    onVerified={(vehicles) => {
                      setVerified(true);
                      setSavedVehicles(vehicles);
                      if (vehicles.length > 0 && vehicles[0]) {
                        setSelectedVehicleId(vehicles[0].vehicleId);
                        setAddingNewVehicle(false);
                      } else {
                        setAddingNewVehicle(true);
                      }
                      setStep(4);
                    }}
                    onError={(message) => showToast(message)}
                  />
                )}

                {step === 3 && verified && (
                  <div className="booking-step-content" role="status">
                    <div className="booking-banner booking-banner-success">
                      <CheckCircle2 size={18} />
                      <span>Your identity is verified. Continue to your vehicle details.</span>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="booking-step-content">
                    <div className="booking-step-header">
                      <div className="booking-step-icon">
                        <Settings size={22} />
                      </div>
                      <div>
                        <h3>Vehicle &amp; Service</h3>
                        <p>Which car and what do you need done?</p>
                      </div>
                    </div>

                    {savedVehicles.length > 0 && (
                      <div className="saved-vehicles-block">
                        <label className="booking-field-label">
                          <CarFront size={15} />
                          <span>Saved Vehicles</span>
                        </label>
                        <div className="saved-vehicles-grid">
                          {savedVehicles.map((vehicle) => {
                            const selected =
                              !addingNewVehicle && selectedVehicleId === vehicle.vehicleId;
                            return (
                              <button
                                key={String(vehicle.vehicleId)}
                                type="button"
                                onClick={() => {
                                  setSelectedVehicleId(vehicle.vehicleId);
                                  setAddingNewVehicle(false);
                                }}
                                className={
                                  selected ? "saved-vehicle-card selected" : "saved-vehicle-card"
                                }
                              >
                                <div className="saved-vehicle-top">
                                  <strong>{vehicle.rego}</strong>
                                  {selected && <Check size={16} />}
                                </div>
                                <span>
                                  {[vehicle.make, vehicle.model, vehicle.year]
                                    .filter(Boolean)
                                    .join(" ") || "No details"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingNewVehicle(true);
                            setSelectedVehicleId(null);
                          }}
                          className={
                            addingNewVehicle ? "add-vehicle-btn selected" : "add-vehicle-btn"
                          }
                        >
                          <Plus size={16} />
                          <span>Add a different vehicle</span>
                        </button>
                      </div>
                    )}

                    {(addingNewVehicle || savedVehicles.length === 0) && (
                      <div className="vehicle-inputs-grid">
                        <div className="vehicle-rego-col">
                          <label className="booking-field-label">
                            Rego <span className="required-mark">*</span>
                          </label>
                          <div className="booking-input-wrap">
                            <CarFront size={18} className="booking-input-icon" />
                            <input
                              type="text"
                              required
                              value={rego}
                              onChange={(event) => setRego(event.target.value.toUpperCase())}
                              className="booking-input has-icon rego-input"
                              placeholder="ABC-123"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="booking-field-label">Make</label>
                          <input
                            type="text"
                            value={make}
                            onChange={(event) => setMake(event.target.value)}
                            className="booking-input"
                            placeholder="Toyota"
                          />
                        </div>
                        <div>
                          <label className="booking-field-label">Model</label>
                          <input
                            type="text"
                            value={model}
                            onChange={(event) => setModel(event.target.value)}
                            className="booking-input"
                            placeholder="Corolla"
                          />
                        </div>
                        <div>
                          <label className="booking-field-label">Year</label>
                          <input
                            type="number"
                            value={year}
                            onChange={(event) => setYear(event.target.value)}
                            className="booking-input"
                            placeholder="2020"
                          />
                        </div>
                      </div>
                    )}

                    <div className="booking-field-group">
                      <label className="booking-field-label">
                        Service Required <span className="required-mark">*</span>
                      </label>
                      <div className="booking-input-wrap">
                        <FileText size={18} className="booking-input-icon" />
                        <input
                          type="text"
                          required
                          value={serviceRequired}
                          onChange={(event) => setServiceRequired(event.target.value)}
                          className="booking-input has-icon"
                          placeholder="e.g. Minor Service, Logbook Service, Repairs"
                        />
                      </div>
                    </div>

                    <div className="booking-field-group">
                      <label className="booking-field-label">Additional Notes</label>
                      <textarea
                        rows={4}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        className="booking-textarea"
                        placeholder="Tell us more about the issue..."
                      />
                    </div>
                  </div>
                )}

                <div className="booking-footer-nav">
                  {step > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={submitting}
                      onClick={() => setStep((current) => Math.max(1, current - 1))}
                    >
                      <ChevronLeft size={18} />
                      <span>Back</span>
                    </Button>
                  ) : (
                    <div />
                  )}

                  {step < 4 ? (
                    <Button
                      type="button"
                      className="booking-primary-btn"
                      disabled={lookingUp}
                      onClick={() => void handleNextStep()}
                    >
                      <span>{lookingUp ? "Checking..." : "Next Step"}</span>
                      <ChevronRight size={18} />
                    </Button>
                  ) : (
                    <Button type="submit" className="booking-submit-btn" disabled={submitting}>
                      {submitting ? (
                        <>
                          <Loader2 size={18} className="spinning" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <span>Submit Request</span>
                          <Check size={18} />
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </form>
          </div>
        )}
      </main>

      {toast && (
        <div className="booking-toast" role="alert">
          <div className={`booking-toast-card ${toast.type}`}>
            <div className="booking-toast-icon">
              {toast.type === "error" ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
            </div>
            <div>
              <strong>{toast.type === "error" ? "Action Required" : "Success"}</strong>
              <p>{toast.message}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
