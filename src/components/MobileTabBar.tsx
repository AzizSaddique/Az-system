import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, User, Briefcase, Compass, Mail } from 'lucide-react';

interface TabItem {
  name: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
}

const TABS: TabItem[] = [
  { name: 'Home', to: '/', icon: Home, end: true },
  { name: 'Projects', to: '/projects', icon: Briefcase },
  { name: 'About', to: '/about', icon: User },
  { name: 'Journey', to: '/journey', icon: Compass },
  { name: 'Contact', to: '/contact', icon: Mail },
];

export const MobileTabBar: React.FC = () => {
  return (
    <nav
      role="navigation"
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/35 shadow-[0_-6px_24px_rgba(0,0,0,0.35)] pb-[max(env(safe-area-inset-bottom,0px),0.35rem)] pt-1"
    >
      <div className="max-w-md mx-auto px-2 flex items-center justify-around">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center flex-1 py-1.5 px-1 min-h-[48px] rounded-xl transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary ${
                  isActive
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobileActiveTabIndicator"
                      className="absolute top-0 w-7 h-0.5 rounded-full bg-secondary"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[11px] font-medium mt-1 leading-none">
                    {tab.name}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileTabBar;
