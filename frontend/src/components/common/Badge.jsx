import React from 'react';

/**
 * Reusable Badge component for civic status indicators and tags.
 * Variants: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
 * Sizes: 'sm' | 'md'
 */
export function Badge({
  children,
  variant = 'neutral',
  size = 'sm',
  hasDot = false,
  className = '',
  ...props
}) {
  const variantClass = `cp-badge-${variant}`;
  const sizeClass = `cp-badge-${size}`;

  return (
    <span className={`cp-badge ${variantClass} ${sizeClass} ${className}`} {...props}>
      {hasDot && <span className="cp-badge-dot" />}
      {children}
    </span>
  );
}

export default Badge;
