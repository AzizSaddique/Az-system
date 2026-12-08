import React, { useEffect, useState } from 'react';
import { API_URL } from '../config/api';
import { Project, ProjectDomain, ThumbnailSource } from '../data/portfolioData';

interface ProjectThumbnailProps {
  project: Project;
  preferHighRes?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
  wrapperClassName?: string;
  showBadge?: boolean;
  badgeText?: string;
}

const resolveImageUrl = (url?: string): string => {
  if (!url) return '';
  if (url.startsWith('/api/')) {
    return `${API_URL}${url}`;
  }
  return url;
};

const SOURCE_BADGE_LABELS: Record<ThumbnailSource, string> = {
  manual: 'Project Photo',
  repo_screenshot: 'Screenshot',
  repo_diagram: 'System Diagram',
  repo_asset: 'Project Visual',
  ai_generated: 'Conceptual Art',
  fallback: 'System Schematic',
};

const DomainInlineGraphic: React.FC<{ domain?: ProjectDomain }> = ({ domain }) => {
  switch (domain) {
    case 'iot_embedded':
    case 'backend_api':
      return (
        <g transform="translate(320, 175)">
          <rect x="-56" y="-40" width="112" height="80" rx="8" fill="#131d25" stroke="#45474a" strokeWidth="1.5" />
          <rect x="-36" y="-24" width="72" height="48" rx="4" fill="#0b141c" stroke="rgb(var(--color-secondary))" strokeWidth="1.5" />
          <path d="M-110,-18 H-56 M-110,0 H-56 M-110,18 H-56 M56,-18 H110 M56,0 H110 M56,18 H110" stroke="rgb(var(--color-secondary))" strokeOpacity="0.65" strokeWidth="2" />
          <path d="M-24,6 Q-10,-14 4,6 T28,-4" fill="none" stroke="rgb(var(--color-secondary))" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'robotics':
      return (
        <g transform="translate(320, 175)">
          <circle cx="0" cy="0" r="82" fill="none" stroke="#45474a" strokeDasharray="5 6" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="54" fill="none" stroke="rgb(var(--color-secondary))" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="28" fill="#131d25" stroke="rgb(var(--color-secondary))" strokeWidth="2" />
          <path d="M0,0 L70,-40 M0,0 L76,20 M0,0 L-64,-30" stroke="rgb(var(--color-secondary))" strokeOpacity="0.6" strokeWidth="1.5" />
          <circle cx="70" cy="-40" r="4" fill="rgb(var(--color-secondary))" />
          <circle cx="76" cy="20" r="3" fill="rgb(var(--color-secondary))" />
        </g>
      );
    case 'database':
      return (
        <g transform="translate(320, 175)">
          <ellipse cx="0" cy="-42" rx="64" ry="15" fill="#172129" stroke="rgb(var(--color-secondary))" strokeWidth="1.5" />
          <path d="M-64,-42 V-8 C-64,2 64,2 64,-8 V-42" fill="#131d25" stroke="#45474a" strokeWidth="1.5" />
          <path d="M-64,-8 V26 C-64,36 64,36 64,26 V-8" fill="#0b141c" stroke="#45474a" strokeWidth="1.5" />
          <path d="M-64,26 V54 C-64,64 64,64 64,54 V26" fill="#131d25" stroke="#45474a" strokeWidth="1.5" />
          <path d="M-110,-14 H-64 M64,14 H110" stroke="rgb(var(--color-secondary))" strokeWidth="2" />
          <circle cx="-110" cy="-14" r="3.5" fill="rgb(var(--color-secondary))" />
          <circle cx="110" cy="14" r="3.5" fill="rgb(var(--color-secondary))" />
        </g>
      );
    case 'ai_desktop':
    case 'data_science':
      return (
        <g transform="translate(320, 175)">
          <polygon points="0,-60 54,-30 54,30 0,60 -54,30 -54,-30" fill="#131d25" stroke="#45474a" strokeWidth="1.5" />
          <polygon points="0,-34 32,-17 32,17 0,34 -32,17 -32,-17" fill="#0b141c" stroke="rgb(var(--color-secondary))" strokeWidth="1.5" />
          <line x1="-100" y1="-34" x2="-32" y2="-17" stroke="rgb(var(--color-secondary))" strokeOpacity="0.6" strokeWidth="1.5" />
          <line x1="100" y1="34" x2="32" y2="17" stroke="rgb(var(--color-secondary))" strokeOpacity="0.6" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="6" fill="rgb(var(--color-secondary))" />
        </g>
      );
    default:
      return (
        <g transform="translate(320, 175)">
          <rect x="-78" y="-48" width="156" height="96" rx="8" fill="#131d25" stroke="#45474a" strokeWidth="1.5" />
          <rect x="-60" y="-30" width="54" height="60" rx="5" fill="#0b141c" stroke="rgb(var(--color-secondary))" strokeOpacity="0.7" strokeWidth="1.5" />
          <rect x="6" y="-30" width="54" height="26" rx="4" fill="#172129" stroke="#45474a" strokeWidth="1.5" />
          <rect x="6" y="4" width="54" height="26" rx="4" fill="#172129" stroke="rgb(var(--color-secondary))" strokeOpacity="0.45" strokeWidth="1.5" />
          <circle cx="-33" cy="0" r="8" fill="none" stroke="rgb(var(--color-secondary))" strokeWidth="1.5" />
        </g>
      );
  }
};

export const ProjectThumbnail: React.FC<ProjectThumbnailProps> = ({
  project,
  preferHighRes = false,
  sizes = '(max-width: 768px) 100vw, 50vw',
  priority = false,
  className = '',
  wrapperClassName = '',
  showBadge = true,
  badgeText,
}) => {
  const thumb = project.thumbnail;
  const rawPrimary = preferHighRes
    ? thumb?.urlLarge || thumb?.url || project.imageUrl
    : thumb?.url || project.imageUrl;
  const rawLarge = thumb?.urlLarge || rawPrimary;
  const rawFallback = thumb?.fallbackStaticUrl;

  const primarySrc = resolveImageUrl(rawPrimary);
  const largeSrc = resolveImageUrl(rawLarge);
  const staticFallbackSrc = resolveImageUrl(rawFallback);

  const [activeSrc, setActiveSrc] = useState<string>(primarySrc);
  const [triedStaticFallback, setTriedStaticFallback] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(!primarySrc);

  useEffect(() => {
    setActiveSrc(primarySrc);
    setTriedStaticFallback(false);
    setIsLoaded(false);
    setHasError(!primarySrc);
  }, [primarySrc]);

  const handleImageError = () => {
    if (!triedStaticFallback && staticFallbackSrc && staticFallbackSrc !== activeSrc) {
      setTriedStaticFallback(true);
      setActiveSrc(staticFallbackSrc);
      return;
    }
    setHasError(true);
  };

  const source: ThumbnailSource = thumb?.source || 'manual';
  const resolvedBadge = badgeText || SOURCE_BADGE_LABELS[source] || 'Project Visual';
  const isConceptual = source === 'ai_generated' || source === 'fallback';
  const altText = thumb?.alt || `${project.title} preview`;

  const canUseSrcSet =
    !triedStaticFallback &&
    Boolean(activeSrc) &&
    Boolean(largeSrc) &&
    activeSrc !== largeSrc;

  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden rounded-xl bg-surface-container-lowest border border-outline-variant/25 ${wrapperClassName}`}
    >
      {/* Clean Loading Shimmer */}
      {!isLoaded && !hasError && (
        <div
          className="absolute inset-0 bg-surface-container-high/35 pointer-events-none"
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-container-highest/40 to-transparent animate-shimmer" />
        </div>
      )}

      {hasError ? (
        <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-[#060f17] text-on-surface select-none">
          <svg
            viewBox="0 0 640 360"
            className="w-full h-full"
            role="img"
            aria-label={altText}
          >
            <defs>
              <pattern id={`grid-${project.id}`} width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#2c363f" strokeOpacity="0.35" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="640" height="360" fill="#060f17" />
            <rect width="640" height="360" fill={`url(#grid-${project.id})`} />
            <DomainInlineGraphic domain={project.domain} />
          </svg>
        </div>
      ) : (
        <img
          src={activeSrc}
          srcSet={canUseSrcSet ? `${activeSrc} 640w, ${largeSrc} 1280w` : undefined}
          sizes={canUseSrcSet ? sizes : undefined}
          alt={altText}
          width={640}
          height={360}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          onLoad={() => setIsLoaded(true)}
          onError={handleImageError}
          className={`w-full h-full object-cover transition-opacity duration-200 ease-out ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}

      {/* Subtle Bottom Vignette */}
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />

      {/* Honest Visual Source Badge */}
      {showBadge && (
        <div
          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium backdrop-blur-md border max-w-[calc(100%-1.25rem)] truncate pointer-events-none ${
            isConceptual
              ? 'bg-[#070d13]/80 border-white/15 text-slate-300'
              : 'bg-[#070d13]/80 border-secondary/35 text-secondary'
          }`}
        >
          {resolvedBadge}
        </div>
      )}
    </div>
  );
};

export default ProjectThumbnail;
