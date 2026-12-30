import React, { useState, Suspense, lazy } from 'react';
import { Bot } from 'lucide-react';

const AiChatWidget = lazy(() => import('./AiChatWidget').then((m) => ({ default: m.AiChatWidget })));

export const AiChatLauncher: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasStartedLoading, setHasStartedLoading] = useState(false);

  // Prefetch chunk when user hovers or focuses on launcher button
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
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpen}
          onMouseEnter={handlePrefetch}
          onFocus={handlePrefetch}
          aria-label="Open AI Portfolio Assistant"
          aria-expanded={isOpen}
          className="fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-50 group flex items-center gap-2.5 px-4 py-3 rounded-full bg-surface-container-high/95 hover:bg-surface-container-highest border border-secondary/50 text-on-surface shadow-2xl hover:shadow-[0_0_24px_rgba(170,224,46,0.35)] transition-all duration-200 hover:scale-105 active:scale-95 animate-launcher-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
        >
          <div className="relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-ping absolute -top-0.5 -right-0.5 opacity-75" />
            <span className="w-2 h-2 rounded-full bg-secondary absolute -top-0.5 -right-0.5" />
            <Bot className="w-5 h-5 text-secondary group-hover:scale-110 transition-transform" />
          </div>
          <div className="flex flex-col text-left">
            <span className="font-sans font-semibold tracking-tight text-sm leading-tight">Aziz AI Assistant</span>
          <span className="font-mono-code text-[9px] text-secondary leading-tight hidden sm:inline">
              ONLINE
            </span>
          </div>
        </button>
      )}

      {isOpen && (
        <Suspense fallback={null}>
          <AiChatWidget defaultOpen={true} onClose={() => setIsOpen(false)} />
        </Suspense>
      )}
    </>
  );
};

export default AiChatLauncher;
