import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  CALLBACK_SUCCESS_MR,
  QUICK_CHIPS,
  answerFor,
  isSensitiveAsk,
  replyToUserText,
  sensitiveRefuse,
  type FaqTopic,
} from "../lib/aiHelpFaq";

type Msg = { id: string; role: "bot" | "user"; text: string };

type CallbackReason = "Flight" | "Hotel" | "Refund" | "Other";

type CallbackRequest = {
  name: string;
  mobile: string;
  reason: CallbackReason;
  createdAt: string;
};

const CALLBACK_KEY = "shubham-holidays-callback-requests";
const WELCOME =
  "नमस्कार! Shubham Holidays AI Help. विमान, हॉटेल, रिचार्ज किंवा Pi Payment बद्दल विचारा — किंवा खालील सूचना निवडा.";

function loadCallbacks(): CallbackRequest[] {
  try {
    const raw = localStorage.getItem(CALLBACK_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CallbackRequest[];
  } catch {
    return [];
  }
}

function saveCallback(entry: CallbackRequest) {
  const next = [entry, ...loadCallbacks()].slice(0, 50);
  localStorage.setItem(CALLBACK_KEY, JSON.stringify(next));
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AiHelpChat() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"chat" | "callback">("chat");
  const [messages, setMessages] = useState<Msg[]>([{ id: "welcome", role: "bot", text: WELCOME }]);
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [reason, setReason] = useState<CallbackReason>("Flight");
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open, view, submitted]);

  function pushBot(text: string) {
    setMessages((m) => [...m, { id: uid(), role: "bot", text }]);
  }

  function pushUser(text: string) {
    setMessages((m) => [...m, { id: uid(), role: "user", text }]);
  }

  function handleTopic(topic: FaqTopic, label?: string) {
    if (label) pushUser(label);
    const lang = label ? replyToUserText(label).lang : "mr";
    pushBot(answerFor(topic, lang));
    if (topic === "contact_us") {
      /* keep chat; Talk to Human is separate */
    }
  }

  function onSend(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput("");
    pushUser(text);
    if (isSensitiveAsk(text)) {
      pushBot(sensitiveRefuse(replyToUserText(text).lang));
      return;
    }
    const { answer } = replyToUserText(text);
    pushBot(answer);
  }

  function openCallback() {
    setView("callback");
    setSubmitted(false);
    setFormError("");
  }

  function onCallbackSubmit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    const mob = mobile.replace(/\D/g, "");
    if (!n) {
      setFormError("Name is required.");
      return;
    }
    if (mob.length < 10) {
      setFormError("Enter a valid mobile number.");
      return;
    }
    saveCallback({
      name: n,
      mobile: mob,
      reason,
      createdAt: new Date().toISOString(),
    });
    setSubmitted(true);
    setName("");
    setMobile("");
    setReason("Flight");
    setFormError("");
  }

  function closePanel() {
    setOpen(false);
    setView("chat");
  }

  return (
    <div className="ai-help-root">
      {open && (
        <div
          className="ai-help-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <header className="ai-help-header">
            <div className="ai-help-header-text">
              <span className="ai-help-online" aria-hidden />
              <h2 id={titleId}>Shubham Holidays - AI Help</h2>
            </div>
            <button type="button" className="ai-help-close" onClick={closePanel} aria-label="Close">
              ×
            </button>
          </header>

          {view === "chat" ? (
            <>
              <div className="ai-help-messages" ref={listRef}>
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`ai-help-bubble ai-help-bubble-${m.role}`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>

              <div className="ai-help-chips" aria-label="Quick suggestions">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    className="ai-help-chip"
                    onClick={() => handleTopic(chip.topic, chip.label)}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="ai-help-actions">
                <button type="button" className="ai-help-human" onClick={openCallback}>
                  Talk to Human
                </button>
              </div>

              <form className="ai-help-compose" onSubmit={onSend}>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type in Marathi, Hindi, or English…"
                  aria-label="Message"
                  autoComplete="off"
                />
                <button type="submit" className="ai-help-send" aria-label="Send">
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="ai-help-callback">
              <button
                type="button"
                className="btn-text ai-help-back"
                onClick={() => {
                  setView("chat");
                  setSubmitted(false);
                }}
              >
                ← Back to chat
              </button>
              <h3>Request a Call Back</h3>
              {submitted ? (
                <p className="ai-help-success" role="status">
                  {CALLBACK_SUCCESS_MR}
                </p>
              ) : (
                <form onSubmit={onCallbackSubmit} className="ai-help-callback-form">
                  <label>
                    Name
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      autoComplete="name"
                    />
                  </label>
                  <label>
                    Mobile Number
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      required
                      autoComplete="tel"
                    />
                  </label>
                  <label>
                    Reason
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value as CallbackReason)}
                    >
                      <option value="Flight">Flight</option>
                      <option value="Hotel">Hotel</option>
                      <option value="Refund">Refund</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  {formError && <p className="error-text">{formError}</p>}
                  <button type="submit" className="btn btn-sea btn-block">
                    Submit Request
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className="ai-help-fab"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={undefined}
        aria-label="AI Help"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.2L4 17.2V4h16v12z" />
          <circle cx="8" cy="10" r="1.2" />
          <circle cx="12" cy="10" r="1.2" />
          <circle cx="16" cy="10" r="1.2" />
        </svg>
        <span>AI Help</span>
      </button>
    </div>
  );
}
