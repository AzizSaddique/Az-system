import React, { useState, useRef, useCallback } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Send,
} from 'lucide-react';
import { TurnstileWidget, TurnstileWidgetRef } from '../components/TurnstileWidget';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { API_URL } from '../config/api';

type SubmissionStatus = 'idle' | 'submitting' | 'success' | 'error';

export const ContactPage: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    scope: 'fullstack',
    message: '',
    nda: false,
    _honeypot: '',
  });

  const [status, setStatus] = useState<SubmissionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]> | null>(null);
  const [charCount, setCharCount] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const turnstileRef = useRef<TurnstileWidgetRef>(null);

  const isFormValid = Boolean(
    formData.name.trim() &&
      formData.email.trim() &&
      formData.message.trim() &&
      formData.message.length <= 800 &&
      turnstileToken
  );

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setFormData({ ...formData, message: text });
    setCharCount(text.length);
  };

  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
    setFieldErrors((prev) => (prev ? { ...prev, turnstileToken: [] } : null));
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('');
  }, []);

  const handleTurnstileError = useCallback(() => {
    setTurnstileToken('');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'submitting' || !isFormValid) return;

    setErrorMessage(null);
    setFieldErrors(null);
    setStatus('submitting');

    try {
      const response = await fetch(`${API_URL}/api/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          scope: formData.scope,
          message: formData.message.trim(),
          nda: Boolean(formData.nda),
          _honeypot: formData._honeypot || undefined,
          turnstileToken,
        }),
      });

      const data = await response.json().catch(() => null);

      if (response.ok) {
        setStatus('success');
        setFormData({
          name: '',
          email: '',
          scope: 'fullstack',
          message: '',
          nda: false,
          _honeypot: '',
        });
        setCharCount(0);
        setTurnstileToken('');
        turnstileRef.current?.reset();
      } else {
        setTurnstileToken('');
        turnstileRef.current?.reset();

        if (response.status === 400) {
          setStatus('error');
          if (data?.errors) {
            setFieldErrors(data.errors);
            const firstErrorMsg = Object.values(data.errors).flat()[0] as string;
            setErrorMessage(
              firstErrorMsg || data.message || 'Please review the highlighted fields.'
            );
          } else {
            setErrorMessage(data?.message || 'Invalid form submission.');
          }
        } else if (response.status === 429) {
          setStatus('error');
          setErrorMessage(
            'Too many requests from your connection. Please wait 15 minutes or email me directly.'
          );
        } else if (response.status === 502) {
          setStatus('error');
          setErrorMessage(
            data?.message ||
              `Security verification failed. Please retry or email ${PORTFOLIO_DATA.personalInfo.email}.`
          );
        } else if (response.status === 503) {
          setStatus('error');
          setErrorMessage(
            data?.message ||
              `Contact service is temporarily unavailable. Please email ${PORTFOLIO_DATA.personalInfo.email}.`
          );
        } else {
          setStatus('error');
          setErrorMessage(
            data?.message ||
              `Something went wrong. Please try again or email ${PORTFOLIO_DATA.personalInfo.email}.`
          );
        }
      }
    } catch {
      setTurnstileToken('');
      turnstileRef.current?.reset();
      setStatus('error');
      setErrorMessage(
        `Unable to reach the server. Please check your connection or email ${PORTFOLIO_DATA.personalInfo.email}.`
      );
    }
  };

  const copyEmailToClipboard = () => {
    navigator.clipboard.writeText(PORTFOLIO_DATA.personalInfo.email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  return (
    <div className="flex flex-col w-full pt-4 sm:pt-6 pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* LEFT COLUMN: Direct Contact & Availability */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Contact
            </p>
            <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl font-bold text-on-surface tracking-tight leading-tight">
              Let’s work <span className="text-secondary">together.</span>
            </h1>
            <p className="text-base text-on-surface-variant leading-relaxed">
              Have a software engineering role, an embedded IoT prototype, or a full-stack project
              to discuss? Send a message or reach out directly — I typically reply within 24 hours.
            </p>
          </div>

          {/* Profile Card */}
          <div className="p-4 rounded-2xl bg-surface-container border border-outline-variant/30 flex items-center gap-3.5">
            <img
              alt="Muhammad Aziz Saddique"
              className="w-12 h-12 rounded-full object-cover border border-outline-variant/40 shrink-0"
              src={PORTFOLIO_DATA.personalInfo.avatarSmall}
              width={48}
              height={48}
              decoding="async"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-on-surface truncate">
                {PORTFOLIO_DATA.personalInfo.name}
              </p>
              <p className="text-xs text-on-surface-variant truncate">
                {PORTFOLIO_DATA.personalInfo.title}
              </p>
              <p className="text-xs text-secondary font-medium mt-0.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0" />
                <span>Available • {PORTFOLIO_DATA.personalInfo.location}</span>
              </p>
            </div>
          </div>

          {/* Direct Contact Channels */}
          <div className="flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-outline">
              Direct Channels
            </h2>

            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/30 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-outline">Email</p>
                <a
                  href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
                  className="text-sm font-medium text-on-surface hover:text-secondary transition-colors truncate block"
                >
                  {PORTFOLIO_DATA.personalInfo.email}
                </a>
              </div>
              <button
                type="button"
                onClick={copyEmailToClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-xs font-medium text-on-surface transition-colors shrink-0 cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-secondary" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-secondary" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <a
              href={PORTFOLIO_DATA.personalInfo.github}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 flex items-center justify-between gap-3 transition-colors group"
            >
              <div>
                <p className="text-xs text-outline">GitHub</p>
                <p className="text-sm font-medium text-on-surface group-hover:text-secondary transition-colors">
                  github.com/AzizSaddique
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-outline group-hover:text-secondary transition-colors" />
            </a>

            <a
              href={PORTFOLIO_DATA.personalInfo.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 flex items-center justify-between gap-3 transition-colors group"
            >
              <div>
                <p className="text-xs text-outline">LinkedIn</p>
                <p className="text-sm font-medium text-on-surface group-hover:text-secondary transition-colors">
                  Muhammad Aziz Saddique
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-outline group-hover:text-secondary transition-colors" />
            </a>
          </div>
        </div>

        {/* RIGHT COLUMN: Clean Contact Form */}
        <div className="lg:col-span-7">
          <div className="p-5 sm:p-7 lg:p-8 rounded-2xl bg-surface-container border border-outline-variant/30 shadow-xl">
            <div className="mb-6 space-y-1">
              <h2 className="font-heading-lg text-xl font-bold text-on-surface">
                Send a Message
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Fill out the form below and your message will go straight to my inbox.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Honeypot Spam Trap */}
              <input
                type="text"
                name="_honeypot"
                value={formData._honeypot}
                onChange={(e) => setFormData({ ...formData, _honeypot: e.target.value })}
                style={{ display: 'none' }}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface" htmlFor="name">
                    Name <span className="text-secondary">*</span>
                  </label>
                  <input
                    id="name"
                    required
                    disabled={status === 'submitting'}
                    type="text"
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (fieldErrors?.name) setFieldErrors({ ...fieldErrors, name: [] });
                    }}
                    placeholder="Your name"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border text-sm text-on-surface placeholder:text-outline/70 focus:outline-none focus:border-secondary transition-colors ${
                      fieldErrors?.name?.length ? 'border-error' : 'border-outline-variant/35'
                    }`}
                  />
                  {fieldErrors?.name?.length ? (
                    <span className="text-xs text-error">{fieldErrors.name[0]}</span>
                  ) : null}
                </div>

                {/* Email */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface" htmlFor="email">
                    Email <span className="text-secondary">*</span>
                  </label>
                  <input
                    id="email"
                    required
                    disabled={status === 'submitting'}
                    type="email"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (fieldErrors?.email) setFieldErrors({ ...fieldErrors, email: [] });
                    }}
                    placeholder="you@company.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border text-sm text-on-surface placeholder:text-outline/70 focus:outline-none focus:border-secondary transition-colors ${
                      fieldErrors?.email?.length ? 'border-error' : 'border-outline-variant/35'
                    }`}
                  />
                  {fieldErrors?.email?.length ? (
                    <span className="text-xs text-error">{fieldErrors.email[0]}</span>
                  ) : null}
                </div>
              </div>

              {/* Topic / Scope */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface" htmlFor="scope">
                  Topic
                </label>
                <select
                  id="scope"
                  required
                  disabled={status === 'submitting'}
                  value={formData.scope}
                  onChange={(e) => setFormData({ ...formData, scope: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/35 text-sm text-on-surface focus:outline-none focus:border-secondary transition-colors cursor-pointer"
                >
                  <option value="fullstack">Full-Stack Web or Mobile Development</option>
                  <option value="iot">IoT &amp; Embedded Hardware Prototyping</option>
                  <option value="career">Full-Time / Engineering Role Opportunity</option>
                  <option value="robotics">Robotics &amp; ROS 2 Collaboration</option>
                  <option value="general">General Inquiry</option>
                </select>
              </div>

              {/* Message */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-on-surface" htmlFor="message">
                    Message <span className="text-secondary">*</span>
                  </label>
                  <span className="text-xs text-outline">{charCount} / 800</span>
                </div>
                <textarea
                  id="message"
                  required
                  disabled={status === 'submitting'}
                  rows={5}
                  maxLength={800}
                  value={formData.message}
                  onChange={handleMessageChange}
                  placeholder="Tell me about your role, project, or timeline..."
                  className={`w-full p-3.5 rounded-xl bg-surface-container-low border text-sm text-on-surface placeholder:text-outline/70 focus:outline-none focus:border-secondary resize-none transition-colors ${
                    fieldErrors?.message?.length ? 'border-error' : 'border-outline-variant/35'
                  }`}
                />
                {fieldErrors?.message?.length ? (
                  <span className="text-xs text-error">{fieldErrors.message[0]}</span>
                ) : null}
              </div>

              {/* NDA Option */}
              <label
                htmlFor="nda"
                className="flex items-center gap-2.5 text-xs sm:text-sm text-on-surface-variant cursor-pointer select-none"
              >
                <input
                  id="nda"
                  type="checkbox"
                  disabled={status === 'submitting'}
                  checked={formData.nda}
                  onChange={(e) => setFormData({ ...formData, nda: e.target.checked })}
                  className="w-4 h-4 rounded accent-secondary cursor-pointer"
                />
                <span>This project requires an NDA before sharing detailed specifications.</span>
              </label>

              {/* Cloudflare Turnstile */}
              <div className="pt-1">
                <TurnstileWidget
                  ref={turnstileRef}
                  onSuccess={handleTurnstileSuccess}
                  onExpire={handleTurnstileExpire}
                  onError={handleTurnstileError}
                  hasError={Boolean(fieldErrors?.turnstileToken?.length)}
                />
                {fieldErrors?.turnstileToken?.length ? (
                  <span className="text-xs text-error block mt-1">
                    {fieldErrors.turnstileToken[0]}
                  </span>
                ) : null}
              </div>

              {/* Submit Button */}
              <button
                id="submit-btn"
                type="submit"
                disabled={!isFormValid || status === 'submitting'}
                aria-disabled={!isFormValid || status === 'submitting'}
                className={`w-full py-3.5 px-6 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors min-h-[46px] btn-micro ${
                  !isFormValid || status === 'submitting'
                    ? 'bg-secondary/35 text-on-secondary/70 cursor-not-allowed'
                    : 'bg-secondary hover:bg-secondary-fixed text-on-secondary cursor-pointer shadow-md'
                }`}
              >
                {status === 'submitting' ? (
                  <>
                    <span className="w-4 h-4 border-2 border-on-secondary border-t-transparent rounded-full animate-spin" />
                    <span>Sending message...</span>
                  </>
                ) : !turnstileToken ? (
                  <span>Complete security check to send</span>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Message</span>
                  </>
                )}
              </button>

              {/* Feedback Banners */}
              {status === 'success' && (
                <div className="p-4 rounded-xl bg-secondary/12 border border-secondary/35 flex items-start gap-3">
                  <CheckCircle2 className="text-secondary w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-on-surface">Message sent</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Thanks for reaching out — I’ll reply within 24 hours.
                    </p>
                  </div>
                </div>
              )}

              {status === 'error' && errorMessage && (
                <div className="p-4 rounded-xl bg-error/10 border border-error/30 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-error">Unable to send message</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{errorMessage}</p>
                  </div>
                </div>
              )}
            </form>

            <div className="mt-5 pt-4 border-t border-outline-variant/25 flex items-center gap-2 text-xs text-outline">
              <Mail className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span>
                Prefer email? Write directly to{' '}
                <a
                  href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
                  className="text-on-surface hover:text-secondary underline"
                >
                  {PORTFOLIO_DATA.personalInfo.email}
                </a>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
