import React, { forwardRef } from 'react';

/**
 * Reusable Select dropdown component.
 */
export const Select = forwardRef(function Select(
  {
    label,
    id,
    options = [],
    error,
    helperText,
    isRequired = false,
    isDisabled = false,
    placeholder = 'Select an option...',
    className = '',
    wrapperClassName = '',
    fullWidth = false,
    children,
    ...props
  },
  ref
) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`cp-form-group ${fullWidth ? 'w-full' : ''} ${wrapperClassName}`}>
      {label && (
        <label htmlFor={selectId} className="cp-label">
          {label}
          {isRequired && <span className="cp-label-required">*</span>}
        </label>
      )}

      <select
        ref={ref}
        id={selectId}
        disabled={isDisabled}
        className={`cp-select ${error ? 'is-invalid' : ''} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${selectId}-error` : helperText ? `${selectId}-helper` : undefined}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {children
          ? children
          : options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
      </select>

      {error && (
        <p id={`${selectId}-error`} className="cp-form-error" role="alert">
          {error}
        </p>
      )}

      {!error && helperText && (
        <p id={`${selectId}-helper`} className="cp-form-helper">
          {helperText}
        </p>
      )}
    </div>
  );
});

export default Select;
