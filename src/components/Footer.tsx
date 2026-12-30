import React from 'react';
import { Link } from 'react-router-dom';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { prefetchRoute } from '../routes/prefetch';

const FOOTER_NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/journey', label: 'Journey' },
  { to: '/contact', label: 'Contact' },
  { to: '/voice-agent', label: 'Voice Agent' },
  { to: '/privacy', label: 'Privacy Policy' },
];

export const Footer: React.FC = () => { const currentYear = new Date().getFullYear();
  return (
    <footer className="relative w-full mt-space-xl bg-[#0c2b1e] text-white pb-32 lg:pb-10"> <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-secondary to-transparent" aria-hidden="true" />
      <div className="max-w-[1200px] mx-auto px-space-md lg:px-space-xl py-space-xl flex flex-col gap-space-xl">
        <div className="grid gap-space-lg md:grid-cols-3 pb-space-lg border-b border-white/10">
          <div className="space-y-space-xs">
            <div className="flex items-center gap-space-sm">
              <span className="font-mono-label text-mono-label text-secondary tracking-widest font-bold">
                AZ // ENGINEERING
              </span>
              <span className="px-space-xs py-0.5 rounded-full bg-surface-container-high text-white/70 font-mono-label text-mono-label">
                V4.2
              </span>
            </div>
            <p className="font-sans text-2xl font-semibold tracking-tight text-white">Muhammad Aziz Saddique</p> <h2 className="font-heading-lg text-heading-lg text-white">
              Beyond Code. Into the Real World.
            </h2>
            <p className="font-body-regular text-body-regular text-white/70 max-w-xl">
              Software Developer • IoT &amp; Embedded Systems • Robotics Enthusiast
            </p>
          </div>
          <div> <h3 className="font-mono-label text-mono-label tracking-widest text-secondary">QUICK LINKS</h3> <nav className="mt-space-md flex flex-col items-start gap-2" aria-label="Footer navigation"> {FOOTER_NAV_LINKS.map((link) => (<Link key={link.label} to={link.to} className="text-body-sm text-white/70 hover:text-secondary transition-colors btn-micro">{link.label}</Link>))} </nav> </div> <div> <h3 className="font-mono-label text-mono-label tracking-widest text-secondary">CONNECT</h3> <div className="mt-space-md flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-code text-xs sm:text-mono-code">
            <a
              className="px-space-sm sm:px-space-md py-space-xs rounded-full bg-white/10 border border-white/15 text-white hover:text-secondary hover:border-secondary/40 transition-colors btn-micro"
              href={PORTFOLIO_DATA.personalInfo.github}
              rel="noopener noreferrer"
              target="_blank"
            >
              github.com/AzizSaddique
            </a>
            <a
              className="px-space-sm sm:px-space-md py-space-xs rounded-full bg-white/10 border border-white/15 text-white hover:text-secondary hover:border-secondary/40 transition-colors btn-micro"
              href={PORTFOLIO_DATA.personalInfo.linkedin}
              rel="noopener noreferrer"
              target="_blank"
            >
              LinkedIn
            </a>
            <a
              className="px-space-sm sm:px-space-md py-space-xs rounded-full bg-white/10 border border-white/15 text-white hover:text-secondary hover:border-secondary/40 transition-colors btn-micro"
              href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
            >
              Email // Direct
            </a>
          </div>
</div>        </div>
        <div className="flex flex-col flex-wrap sm:flex-row justify-between items-start sm:items-center gap-x-space-md gap-y-1.5 font-mono-label text-[10px] sm:text-mono-label text-white/70 pb-space-md border-b border-white/10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="whitespace-nowrap">DOMAIN: FULL-STACK • IOT • ROBOTICS</span>
            <span className="hidden" aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-secondary"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary animate-pulse" />OPEN FOR COLLABORATION</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-space-md gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              PORTFOLIO STATUS: ACTIVE
            </span>
            <span className="whitespace-nowrap">AZ-SYS // 2026</span>
          </div>
        </div>

        {/* Professional Copyright Notice */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-space-xs font-mono-label text-mono-label text-white/70 text-[12px]">
          <span className='text-[11px]'>© {currentYear} AZ / SYSTEMS. All rights reserved.</span>
          <span className="text-white/70 uppercase tracking-wider text-[11px]">AZIZSADDIQUE.SITE</span> <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="rounded-full bg-white/10 border border-white/15 px-space-md py-space-xs text-white hover:text-secondary hover:border-secondary/60 transition-colors btn-micro">Back to top ↑</button>
        </div>
      </div>
    </footer>
  );
};
