import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { PORTFOLIO_FAQ_ITEMS } from '../data/faqData';

export const PortfolioFaq: React.FC = () => {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="py-space-xl w-full"
    >
      <div className="bg-surface-container rounded-2xl p-5 sm:p-space-lg lg:p-space-xl shadow-xl border border-outline-variant/20 flex flex-col gap-space-lg">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-space-sm">
          <div className="flex flex-col gap-space-xs">
            <span className="font-mono-label text-mono-label text-secondary uppercase tracking-widest">
              QUESTIONS &amp; TECHNICAL OVERVIEW
            </span>
            <h2
              id="faq-heading"
              className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface"
            >
              Frequently Asked Questions
            </h2>
          </div>
          <span className="font-mono-label text-[11px] sm:text-mono-label text-outline uppercase tracking-wider">
            {PORTFOLIO_FAQ_ITEMS.length} VERIFIED ENTRIES
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md items-start">
          {PORTFOLIO_FAQ_ITEMS.map((item, idx) => (
            <details
              key={item.id}
              open={idx === 0}
              className="group rounded-xl bg-surface-container-low border border-outline-variant/20 open:border-secondary/40 transition-colors duration-200 overflow-hidden"
            >
              <summary className="list-none cursor-pointer p-space-md flex items-start justify-between gap-space-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-xl">
                <h3 className="font-heading-md text-base sm:text-heading-md font-semibold text-on-surface group-hover:text-secondary transition-colors leading-snug">
                  {item.question}
                </h3>
                <ChevronDown
                  className="w-4 h-4 text-secondary shrink-0 mt-1 transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-space-md pb-space-md pt-0 flex flex-col gap-space-xs">
                <p className="font-body-regular text-sm text-on-surface-variant leading-relaxed">
                  {item.answer}
                </p>
                {item.ctaTo && item.ctaLabel && (
                  <Link
                    to={item.ctaTo}
                    className="inline-flex items-center gap-1.5 font-mono-code text-xs font-semibold text-secondary hover:underline w-fit pt-1"
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PortfolioFaq;
