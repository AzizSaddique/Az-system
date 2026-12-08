import React, { useState } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  aspectRatioClass?: string;
  wrapperClassName?: string;
  priority?: boolean;
  skeletonLabel?: string;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  className = '',
  wrapperClassName = '',
  aspectRatioClass = '',
  priority = false,
  width,
  height,
  skeletonLabel: _skeletonLabel,
  ...props
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-surface-container-low ${aspectRatioClass} ${wrapperClassName}`}
    >
      {!isLoaded && !hasError && (
        <div
          className="absolute inset-0 bg-surface-container-high/35 pointer-events-none"
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-container-highest/35 to-transparent animate-shimmer" />
        </div>
      )}

      {hasError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-surface-container-low text-outline text-xs border border-outline-variant/20">
          <span className="text-on-surface-variant font-medium">Image unavailable</span>
          {alt && (
            <span className="text-[11px] opacity-75 mt-1 line-clamp-2 max-w-full">
              {alt}
            </span>
          )}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          // @ts-expect-error fetchpriority is a valid HTML attribute supported in modern browsers
          fetchpriority={priority ? 'high' : 'auto'}
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          className={`transition-opacity duration-200 ease-out ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
          {...props}
        />
      )}
    </div>
  );
};

export default LazyImage;
