import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, ExternalLink, Download, Mail, ChevronDown, FileText } from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { useTheme } from '../context/ThemeContext';
import resumePdf from '../assets/M.AZIZ SADDQIUE CV.pdf';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'About', to: '/about' },
  { label: 'Journey', to: '/journey' },
  { label: 'Contact', to: '/contact' },
];

export const Navbar: React.FC = () => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setIsProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node) &&
        profileTriggerRef.current &&
        !profileTriggerRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isProfileOpen) {
        setIsProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileOpen]);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 pt-2.5 sm:pt-3.5 pointer-events-none">
      <div className="pointer-events-auto h-14 sm:h-16 max-w-[1160px] w-full mx-auto px-3 sm:px-5 flex items-center justify-between rounded-2xl bg-surface-container-lowest/85 backdrop-blur-xl shadow-[0_8px_28px_rgba(0,0,0,0.28)] border border-outline-variant/35">
        {/* Personal Identity Brand */}
        <Link
          to="/"
          className="flex items-center gap-2.5 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
          aria-label="Muhammad Aziz Saddique — Home"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-surface-container-high flex items-center justify-center border border-outline-variant/45 group-hover:border-secondary/60 transition-colors shrink-0">
            <span className="font-mono-code font-bold text-secondary text-xs sm:text-sm tracking-tight">
              AZ
            </span>
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-heading-md text-sm sm:text-[15px] font-semibold tracking-tight text-on-surface whitespace-nowrap">
              Aziz Saddique
            </span>
            <span className="text-[11px] text-outline hidden sm:inline">
              Full-Stack &amp; IoT Engineer
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-surface-container-low/80 border border-outline-variant/25"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="relative px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              >
                {isActive && (
                  <motion.span
                    layoutId="activeDesktopNav"
                    className="absolute inset-0 rounded-lg bg-surface-container-highest border border-secondary/35"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span
                  className={`relative z-10 transition-colors ${
                    isActive
                      ? 'text-on-surface font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            className="w-9 h-9 rounded-lg bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/35 hover:border-secondary/45 text-on-surface-variant hover:text-secondary flex items-center justify-center transition-colors shrink-0 btn-micro cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-secondary" />
            ) : (
              <Moon className="w-4 h-4 text-secondary" />
            )}
          </button>

          {/* Resume Button (Tablet & Desktop) */}
          <a
            href={resumePdf}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/35 hover:border-secondary/45 text-xs sm:text-sm font-medium text-on-surface transition-colors btn-micro"
          >
            <FileText className="w-3.5 h-3.5 text-secondary" />
            <span>Resume</span>
          </a>

          {/* Profile & Quick Actions Menu */}
          <div className="relative">
            <button
              ref={profileTriggerRef}
              type="button"
              onClick={() => setIsProfileOpen((prev) => !prev)}
              aria-label="Open profile and resume menu"
              aria-expanded={isProfileOpen}
              aria-haspopup="true"
              className={`flex items-center gap-1 p-0.5 pr-1 sm:pr-1.5 rounded-full border transition-colors cursor-pointer ${
                isProfileOpen
                  ? 'border-secondary bg-surface-container-high'
                  : 'border-outline-variant/35 hover:border-secondary/50 bg-surface-container-low'
              }`}
            >
              <div className="relative">
                <img
                  alt="Muhammad Aziz Saddique"
                  className="w-8 h-8 rounded-full object-cover"
                  src={PORTFOLIO_DATA.personalInfo.avatarSmall}
                  width={32}
                  height={32}
                  decoding="async"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-secondary border-2 border-surface-container-lowest" />
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-on-surface-variant transition-transform duration-150 ${
                  isProfileOpen ? 'rotate-180 text-secondary' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isProfileOpen && (
                <motion.div
                  ref={profileMenuRef}
                  role="menu"
                  aria-label="Profile and resume actions"
                  initial={{ opacity: 0, scale: 0.97, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: -4 }}
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute right-0 top-full mt-2.5 w-[272px] sm:w-[296px] rounded-2xl bg-surface-container-lowest/95 backdrop-blur-2xl border border-outline-variant/45 shadow-2xl p-4 z-50 flex flex-col gap-3 origin-top-right"
                >
                  <div className="flex items-center gap-3 pb-3 border-b border-outline-variant/25">
                    <img
                      alt="Muhammad Aziz Saddique"
                      className="w-11 h-11 rounded-full object-cover border border-outline-variant/40 shrink-0"
                      src={PORTFOLIO_DATA.personalInfo.avatarSmall}
                      width={44}
                      height={44}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">
                        {PORTFOLIO_DATA.personalInfo.name}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {PORTFOLIO_DATA.personalInfo.title}
                      </p>
                      <p className="text-[11px] text-secondary font-medium mt-0.5 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                        Available for engineering roles
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <a
                      href={resumePdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs sm:text-sm text-on-surface hover:bg-surface-container-high transition-colors"
                    >
                      <span>View Resume (PDF)</span>
                      <ExternalLink className="w-3.5 h-3.5 text-secondary" />
                    </a>

                    <a
                      href={resumePdf}
                      download="Muhammad_Aziz_Saddique_Resume.pdf"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs sm:text-sm bg-secondary/15 text-secondary hover:bg-secondary hover:text-on-secondary font-medium transition-colors"
                    >
                      <span>Download Resume</span>
                      <Download className="w-3.5 h-3.5" />
                    </a>

                    <Link
                      to="/contact"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs sm:text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                    >
                      <span>Contact Me</span>
                      <Mail className="w-3.5 h-3.5 text-outline" />
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
