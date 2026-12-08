import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ExternalLink, FileText, Mail } from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import resumePdf from '../assets/M.AZIZ SADDQIUE CV.pdf';

const FOOTER_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'About', to: '/about' },
  { label: 'Journey', to: '/journey' },
  { label: 'Contact', to: '/contact' },
];

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full border-t border-outline-variant/30 bg-surface-container-lowest/90">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-24 lg:pb-10">
        {/* Main Balanced Columns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-8 border-b border-outline-variant/25">
          {/* Column 1: Identity & Availability */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 w-fit group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-lg"
            >
              <div className="w-8 h-8 rounded-lg bg-surface-container-high border border-outline-variant/45 group-hover:border-secondary/60 flex items-center justify-center transition-colors">
                <span className="font-mono-code font-bold text-xs text-secondary">AZ</span>
              </div>
              <span className="font-heading-md text-base font-semibold text-on-surface">
                {PORTFOLIO_DATA.personalInfo.name}
              </span>
            </Link>

            <p className="text-sm text-on-surface-variant leading-relaxed max-w-md">
              Full-Stack Developer and Embedded IoT &amp; Robotics Engineer building reliable web
              applications, mobile software, and connected hardware systems.
            </p>

            <div className="inline-flex items-center gap-2 text-xs text-on-surface-variant pt-1">
              <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
              <span>Available for software, IoT, and robotics engineering roles</span>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="md:col-span-3 flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
              Navigation
            </h2>
            <nav aria-label="Footer navigation" className="flex flex-col gap-2">
              {FOOTER_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="text-sm text-on-surface-variant hover:text-secondary transition-colors w-fit"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Column 3: Social & Direct Contact */}
          <div className="md:col-span-4 flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
              Connect
            </h2>
            <div className="flex flex-col gap-2 text-sm">
              <a
                href={PORTFOLIO_DATA.personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-secondary transition-colors w-fit"
              >
                <span>GitHub (@AzizSaddique)</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>

              <a
                href={PORTFOLIO_DATA.personalInfo.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-secondary transition-colors w-fit"
              >
                <span>LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>

              <a
                href={resumePdf}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-secondary transition-colors w-fit"
              >
                <FileText className="w-3.5 h-3.5 opacity-80" />
                <span>Resume (PDF)</span>
              </a>

              <a
                href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
                className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-secondary transition-colors w-fit break-all"
              >
                <Mail className="w-3.5 h-3.5 opacity-80 shrink-0" />
                <span>{PORTFOLIO_DATA.personalInfo.email}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Back-to-Top Row */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-outline">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              © {currentYear} {PORTFOLIO_DATA.personalInfo.name}. All rights reserved.
            </span>
            <span className="hidden sm:inline text-outline-variant">•</span>
            <span>{PORTFOLIO_DATA.personalInfo.location}</span>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll back to top"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/35 hover:border-secondary/45 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer btn-micro"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5 text-secondary" />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
