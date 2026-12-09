export interface VerifiedTestimonial {
  id: string;
  quote: string;
  authorName: string;
  authorRole: string;
  organization: string;
  projectContext?: string;
  verifiedDate?: string;
  /** Must be explicitly true only when the author gave permission to publish on this portfolio. */
  consentConfirmed: true;
}

/**
 * Intentionally empty until verified, permission-granted recommendations are supplied
 * directly by the portfolio owner. Never add fabricated quotes, names, or ratings.
 */
export const VERIFIED_TESTIMONIALS: VerifiedTestimonial[] = [];
