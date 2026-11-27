import React, { forwardRef } from 'react';

/**
 * Reusable Form Input component with label, helper, error, and icon slots.
 */
export const Input = forwardRef(function Input(
  {
    label,
    id,
    type = 'text',
    error,
    isInvalid,
    errorMessage,
    fullWidth,
    helperText,
    isRequired = false,
    isDisabled = false,
    iconLeft,
    iconRight,
    className = '',
    wrapperClassName = '',
    ...props
  },
  ref
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const hasIconLeft = Boolean(iconLeft);
  const hasIconRight = Boolean(iconRight);
  const finalError = error || errorMessage;
  const isErr = Boolean(finalError || isInvalid);

  return (
    <div className={`cp-form-group ${fullWidth ? 'w-full' : ''} ${wrapperClassName}`}>
      {label && (
        <label htmlFor={inputId} className="cp-label">
          {label}
          {isRequired && <span className="cp-label-required">*</span>}
        </label>
      )}

      <div className="cp-input-wrapper">
        {hasIconLeft && <span className="cp-input-icon-left">{iconLeft}</span>}
        <input
          ref={ref}
          id={inputId}
          type={type}
          disabled={isDisabled}
          className={`cp-input ${hasIconLeft ? 'has-icon-left' : ''} ${hasIconRight ? 'has-icon-right' : ''} ${isErr ? 'is-invalid' : ''} ${className}`}
          aria-invalid={isErr}
          aria-describedby={finalError ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          {...props}
        />
        {hasIconRight && <span className="cp-input-icon-right">{iconRight}</span>}
      </div>

      {finalError && (
        <p id={`${inputId}-error`} className="cp-form-error" role="alert">
          {finalError}
        </p>
      )}

      {!finalError && helperText && (
        <p id={`${inputId}-helper`} className="cp-form-helper">
          {helperText}
        </p>
      )}
    </div>
  );
});

export default Input;
