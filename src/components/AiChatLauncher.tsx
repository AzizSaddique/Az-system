import React, { useState, Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare } from 'lucide-react';

const AiChatWidget = lazy(() => import('./AiChatWidget').then((m) => ({ default: m.AiChatWidget })));

export const AiChatLauncher: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasStartedLoading, setHasStartedLoading] = useState(false);

  const handlePrefetch = () => {
    if (!hasStartedLoading) {
      setHasStartedLoading(true);
      import('./AiChatWidget');
    }
  };

  const handleOpen = () => {
    setHasStartedLoading(true);
    setIsOpen(true);
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="launcher-btn"
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={handleOpen}
            onMouseEnter={handlePrefetch}
            onFocus={handlePrefetch}
            aria-label="Open AI Portfolio Assistant"
            aria-expanded={isOpen}
            className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-surface-container-high hover:bg-surface-container-highest backdrop-blur-xl border border-secondary/40 text-on-surface shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-colors btn-micro cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-secondary" />
            <span className="text-xs font-medium text-on-surface hidden sm:inline">
              Ask AI
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {isOpen && (
        <Suspense fallback={null}>
          <AiChatWidget defaultOpen={true} onClose={() => setIsOpen(false)} />
        </Suspense>
      )}
    </>
  );
};

export default AiChatLauncher;
