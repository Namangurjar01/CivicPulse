import React, { forwardRef } from 'react';

/**
 * Reusable Textarea component with label, error, and helper texts.
 */
export const Textarea = forwardRef(function Textarea(
  {
    label,
    id,
    rows = 4,
    error,
    isInvalid,
    errorMessage,
    fullWidth = false,
    helperText,
    isRequired = false,
    isDisabled = false,
    className = '',
    wrapperClassName = '',
    ...props
  },
  ref
) {
  const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const finalError = error || errorMessage;
  const isErr = Boolean(finalError || isInvalid);

  return (
    <div className={`cp-form-group ${fullWidth ? 'w-full' : ''} ${wrapperClassName}`}>
      {label && (
        <label htmlFor={textareaId} className="cp-label">
          {label}
          {isRequired && <span className="cp-label-required">*</span>}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={isDisabled}
        className={`cp-textarea ${isErr ? 'is-invalid' : ''} ${className}`}
        aria-invalid={isErr}
        aria-describedby={finalError ? `${textareaId}-error` : helperText ? `${textareaId}-helper` : undefined}
        {...props}
      />

      {finalError && (
        <p id={`${textareaId}-error`} className="cp-form-error" role="alert">
          {finalError}
        </p>
      )}

      {!finalError && helperText && (
        <p id={`${textareaId}-helper`} className="cp-form-helper">
          {helperText}
        </p>
      )}
    </div>
  );
});

export default Textarea;
