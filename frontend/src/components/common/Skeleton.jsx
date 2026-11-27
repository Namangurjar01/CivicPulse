import React from 'react';

/**
 * Reusable Skeleton loader for asynchronous data states.
 * Variant: 'text', 'rect', 'circle'
 */
export function Skeleton({
  variant = 'rect',
  width,
  height,
  className = '',
  style = {},
  ...props
}) {
  const customStyle = {
    width: width || (variant === 'circle' ? '40px' : '100%'),
    height: height || (variant === 'circle' ? '40px' : variant === 'text' ? '1rem' : '4rem'),
    ...style,
  };

  const variantClass = variant === 'circle' ? 'cp-skeleton-circle' : variant === 'text' ? 'cp-skeleton-text' : '';

  return (
    <div
      className={`cp-skeleton ${variantClass} ${className}`}
      style={customStyle}
      aria-hidden="true"
      {...props}
    />
  );
}

export default Skeleton;
