import React from 'react';

/**
 * Reusable Spinner component for loading states.
 * Sizes: 'sm', 'md', 'lg'
 */
export function Spinner({ size = 'md', className = '', ...props }) {
  const sizeClass = `cp-spinner-${size}`;
  return (
    <span
      className={`cp-spinner ${sizeClass} ${className}`}
      role="status"
      aria-label="Loading"
      {...props}
    />
  );
}

export default Spinner;
