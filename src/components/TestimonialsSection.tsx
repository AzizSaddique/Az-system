import React from 'react';
import { Quote } from 'lucide-react';
import { VerifiedTestimonial, VERIFIED_TESTIMONIALS } from '../data/testimonialsData';

interface TestimonialsSectionProps {
  testimonials?: VerifiedTestimonial[];
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({
  testimonials = VERIFIED_TESTIMONIALS,
}) => {
  const publishable = testimonials.filter(
    (item) =>
      item.consentConfirmed === true &&
      Boolean(item.quote?.trim()) &&
      Boolean(item.authorName?.trim()) &&
      Boolean(item.authorRole?.trim()) &&
      Boolean(item.organization?.trim())
  );

  // Render nothing unless genuine permission-verified recommendations are present
  if (publishable.length === 0) {
    return null;
  }

  return (
    <section
      id="recommendations"
      aria-labelledby="recommendations-heading"
      className="py-space-xl w-full"
    >
      <div className="flex flex-col gap-space-xs mb-space-lg">
        <span className="font-mono-label text-mono-label text-secondary uppercase tracking-widest">
          VERIFIED ENDORSEMENTS
        </span>
        <h2
          id="recommendations-heading"
          className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface"
        >
          Recommendations &amp; Collaboration Notes
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {publishable.map((item) => (
          <article
            key={item.id}
            className="bg-surface-container p-space-lg rounded-2xl border border-outline-variant/20 shadow-lg flex flex-col justify-between gap-space-md"
          >
            <div className="flex flex-col gap-space-sm">
              <Quote className="w-5 h-5 text-secondary shrink-0" aria-hidden="true" />
              <blockquote className="font-body-regular text-sm sm:text-body-regular text-on-surface-variant leading-relaxed">
                “{item.quote}”
              </blockquote>
            </div>

            <footer className="pt-space-sm border-t border-outline-variant/15 flex items-center justify-between gap-space-sm">
              <div className="min-w-0">
                <p className="font-heading-md text-sm font-bold text-on-surface truncate">
                  {item.authorName}
                </p>
                <p className="font-mono-code text-xs text-outline truncate">
                  {item.authorRole} • {item.organization}
                </p>
              </div>
              {item.projectContext && (
                <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-surface-container-low text-secondary shrink-0">
                  {item.projectContext}
                </span>
              )}
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
};

export default TestimonialsSection;
