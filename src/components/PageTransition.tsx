import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export const PageTransition: React.FC<PageTransitionProps> = ({ children, className = '' }) => {
  const location = useLocation();
  const [shouldReduceMotion, setShouldReduceMotion] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setShouldReduceMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setShouldReduceMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div
      key={location.pathname}
      className={`w-full flex-grow flex flex-col ${shouldReduceMotion ? '' : 'animate-page-enter'} ${className}`}
    >
      {children}
    </div>
  );
};

export default PageTransition;
