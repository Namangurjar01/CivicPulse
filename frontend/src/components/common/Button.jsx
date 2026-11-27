import React from 'react';
import Spinner from './Spinner';

/**
 * Reusable Button component with civic design system styling.
 * Variants: 'primary' | 'secondary' | 'outline' | 'ghost' | 'success' | 'danger'
 * Sizes: 'sm' | 'md' | 'lg'
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loading = false,
  isDisabled = false,
  iconLeft,
  iconRight,
  className = '',
  type = 'button',
  fullWidth = false,
  ...props
}) {
  const isSpinning = Boolean(isLoading || loading);
  const variantClass = `cp-btn-${variant}`;
  const sizeClass = `cp-btn-${size}`;
  const widthClass = fullWidth ? 'w-full' : '';
  const disabled = isDisabled || isSpinning;

  return (
    <button
      type={type}
      disabled={disabled}
      className={`cp-btn ${variantClass} ${sizeClass} ${widthClass} ${disabled ? 'is-disabled' : ''} ${className}`}
      {...props}
    >
      {isSpinning ? (
        <>
          <Spinner size="sm" />
          <span>{children}</span>
        </>
      ) : (
        <>
          {iconLeft && <span className="cp-btn-icon-left">{iconLeft}</span>}
          {children && <span>{children}</span>}
          {iconRight && <span className="cp-btn-icon-right">{iconRight}</span>}
        </>
      )}
    </button>
  );
}

export default Button;
