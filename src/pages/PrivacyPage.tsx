import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Mail } from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { ScrollReveal } from '../components/ScrollReveal';

interface PolicySection {
  id: string;
  label: string;
  title: string;
  paragraphs: React.ReactNode[];
  bullets?: React.ReactNode[];
}

export const PrivacyPage: React.FC = () => {
  const sections: PolicySection[] = [
    {
      id: 'overview',
      label: 'SECTION_01 // SCOPE',
      title: 'Overview & Tracking',
      paragraphs: [
        <>
          This Privacy Policy describes how personal information and browser data are handled on{' '}
          <span className="font-mono-code text-on-surface">https://azizsaddique.site</span>, the
          personal engineering portfolio of Muhammad Aziz Saddique.
        </>,
        <>
          Based on the application source code, this site does not install first-party advertising
          trackers, analytics scripts, or tracking cookies.
        </>,
      ],
    },
    {
      id: 'contact-form',
      label: 'SECTION_02 // CONTACT DISPATCH',
      title: 'Contact Form & Email Delivery',
      paragraphs: [
        <>
          When you submit the form on the <Link to="/contact" className="text-secondary hover:underline">Contact</Link>{' '}
          page (<span className="font-mono-code text-on-surface">POST /api/contact</span>), the
          following fields are sent to the backend service: your name, email address, selected
          project scope, optional NDA preference flag, message text, and a Cloudflare Turnstile
          verification token.
        </>,
      ],
      bullets: [
        <>
          <strong className="text-on-surface">First-party handling:</strong> The backend validates
          the submission and dispatches an email notification to the portfolio owner. Contact
          submissions are not saved to a first-party database or disk file by this application.
          Operational server logs record delivery status and email provider message IDs without
          logging message bodies.
        </>,
        <>
          <strong className="text-on-surface">Third-party processor — Cloudflare Turnstile:</strong>{' '}
          The contact page loads Cloudflare&apos;s Turnstile verification script on demand, and the
          backend sends the verification token along with the client IP address (when available) to
          Cloudflare&apos;s Siteverify endpoint to block automated spam. Cloudflare&apos;s own data
          handling and retention periods are external and unknown from this codebase.
        </>,
        <>
          <strong className="text-on-surface">Third-party processor — Resend:</strong> Verified
          contact messages are delivered via the Resend email API with your address set as the
          reply-to header. Resend&apos;s storage, delivery logs, and retention periods are governed
          externally by Resend and are unknown from this codebase.
        </>,
      ],
    },
    {
      id: 'ai-assistant',
      label: 'SECTION_03 // AI ASSISTANT',
      title: 'AI Portfolio Assistant',
      paragraphs: [
        <>
          The optional AI assistant sends your submitted prompt and up to 10 recent dialogue turns
          from the active conversation (<span className="font-mono-code text-on-surface">POST /api/chat</span>)
          to the backend service. Please do not submit sensitive personal, financial, or
          confidential information through the chat widget.
        </>,
      ],
      bullets: [
        <>
          <strong className="text-on-surface">First-party handling:</strong> Conversation history is
          held only in in-memory browser component state and is cleared when you reset the chat or
          reload the page. The first-party backend does not store chat transcripts in a database.
        </>,
        <>
          <strong className="text-on-surface">Third-party processor — Google Gemini API:</strong>{' '}
          The backend forwards prompts and recent conversation context to the Google Gemini API to
          generate a response. Google&apos;s retention, logging, and processing terms are governed
          externally by Google and are unknown from this codebase.
        </>,
      ],
    },
    {
      id: 'infrastructure-logs',
      label: 'SECTION_04 // SECURITY & HOSTING',
      title: 'Rate Limiting & Server Logs',
      paragraphs: [
        <>
          To prevent abuse and protect API quotas, the backend applies IP-based rate limiting using{' '}
          <span className="font-mono-code text-on-surface">express-rate-limit</span> with
          in-memory counters over 15-minute rolling windows. Counters are keyed by client IP address
          and clear automatically after the window expires or when the server restarts.
        </>,
        <>
          The frontend and backend are hosted on separate cloud platforms (Vercel and Render). Those
          hosting providers may collect standard HTTP access logs (such as IP address, browser
          user-agent, requested path, and timestamps). Exact platform log retention periods are
          managed by each provider and are unknown from this codebase.
        </>,
      ],
    },
    {
      id: 'browser-storage',
      label: 'SECTION_05 // CLIENT STORAGE',
      title: 'Browser Storage (localStorage & sessionStorage)',
      paragraphs: [
        <>
          This site uses browser storage solely for functional preferences and performance caching.
          No third-party advertising identifiers are stored by first-party code.
        </>,
      ],
      bullets: [
        <>
          <span className="font-mono-code text-on-surface">localStorage</span> keys:{' '}
          <span className="font-mono-code text-secondary">theme</span> and{' '}
          <span className="font-mono-code text-secondary">portfolio-theme</span> (saved light/dark
          theme preference), and{' '}
          <span className="font-mono-code text-secondary">az_portfolio_projects_v2</span> (cached
          public project metadata returned by{' '}
          <span className="font-mono-code text-on-surface">/api/projects</span>).
        </>,
        <>
          <span className="font-mono-code text-on-surface">sessionStorage</span> keys:{' '}
          <span className="font-mono-code text-secondary">az_app_booted</span> (avoids replaying the
          initial loader during the same tab session), and{' '}
          <span className="font-mono-code text-secondary">az_portfolio_projects_v2</span> (session
          cache of public project metadata).
        </>,
        <>You can clear these entries at any time through your browser settings.</>,
      ],
    },
    {
      id: 'public-data-links',
      label: 'SECTION_06 // EXTERNAL RESOURCES',
      title: 'Public Repositories & External Links',
      paragraphs: [
        <>
          Project cards displayed on this site are synchronized from the owner&apos;s public GitHub
          repositories and contain repository metadata rather than visitor information. External
          links to GitHub, LinkedIn, and live project demos lead to third-party services governed by
          their own privacy policies.
        </>,
      ],
    },
    {
      id: 'contact',
      label: 'SECTION_07 // QUESTIONS',
      title: 'Contact for Privacy Questions',
      paragraphs: [
        <>
          If you have questions about how this portfolio handles a message you sent or want to
          request removal of an email thread from the owner&apos;s inbox, please reach out directly
          using the email address below.
        </>,
      ],
    },
  ];

  return (
    <div className="flex flex-col w-full text-on-surface space-y-space-lg pb-space-xl">
      <section className="relative pt-space-md pb-space-md flex flex-col gap-space-sm border-b border-outline-variant/20">
        <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-surface-container-high w-fit font-mono-label text-[10px] sm:text-mono-label text-secondary font-semibold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>DOCUMENTATION // PRIVACY POLICY</span>
        </div>

        <h1 className="font-display-2xl text-3xl sm:text-4xl lg:text-display-2xl font-bold tracking-tight text-on-surface leading-tight">
          Privacy <span className="text-secondary">Policy</span>
        </h1>

        <p className="font-body-lg text-sm sm:text-body-lg text-on-surface-variant max-w-3xl">
          Plain-language summary of what this portfolio processes, which third-party services are
          involved, and which browser storage keys are used — grounded directly in the site&apos;s
          implementation.
        </p>

        <div className="flex flex-wrap items-center gap-space-md pt-space-xs font-mono-code text-xs text-outline">
          <span>EFFECTIVE: DECEMBER 2026</span>
          <span className="hidden sm:inline">•</span>
          <span>DOMAIN: AZIZSADDIQUE.SITE</span>
        </div>
      </section>

      <div className="flex flex-col gap-space-md">
        {sections.map((section, idx) => (
          <ScrollReveal key={section.id} delay={Math.min(idx * 0.04, 0.2)}>
            <section
              id={section.id}
              className="p-4 sm:p-space-lg rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-space-sm"
            >
              <span className="font-mono-label text-[10px] sm:text-mono-label text-secondary tracking-widest uppercase">
                {section.label}
              </span>
              <h2 className="font-heading-md text-lg sm:text-heading-md font-bold text-on-surface">
                {section.title}
              </h2>
              <div className="space-y-space-xs font-body-regular text-sm sm:text-body-regular text-on-surface-variant leading-relaxed">
                {section.paragraphs.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </div>
              {section.bullets && (
                <ul className="list-disc pl-5 space-y-2 font-body-regular text-sm sm:text-body-regular text-on-surface-variant leading-relaxed pt-1">
                  {section.bullets.map((bullet, bIdx) => (
                    <li key={bIdx}>{bullet}</li>
                  ))}
                </ul>
              )}
              {section.id === 'contact' && (
                <div className="flex flex-wrap items-center gap-space-sm pt-space-xs">
                  <a
                    href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
                    className="inline-flex items-center gap-2 px-space-md py-space-xs rounded-lg bg-secondary text-on-secondary font-mono-code text-xs sm:text-mono-code font-bold hover:bg-secondary-fixed transition-colors min-h-[40px]"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>{PORTFOLIO_DATA.personalInfo.email}</span>
                  </a>
                  <Link
                    to="/"
                    className="inline-flex items-center gap-2 px-space-md py-space-xs rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface hover:text-secondary font-mono-code text-xs sm:text-mono-code transition-colors min-h-[40px]"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>Return Home</span>
                  </Link>
                </div>
              )}
            </section>
          </ScrollReveal>
        ))}
      </div>
    </div>
  );
};

export default PrivacyPage;
