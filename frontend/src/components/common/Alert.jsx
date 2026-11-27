import React from 'react';
import Icon from './Icon';

/**
 * Reusable Alert component for notifications and banner alerts.
 * Variants: 'info' | 'success' | 'warning' | 'danger'
 */
export function Alert({
  variant = 'info',
  title,
  children,
  onClose,
  className = '',
  ...props
}) {
  const variantClass = `cp-alert-${variant}`;

  const defaultIconName = {
    info: 'info',
    success: 'check',
    warning: 'alert-triangle',
    danger: 'alert-circle',
  }[variant] || 'info';

  return (
    <div
      role="alert"
      className={`cp-alert ${variantClass} ${className}`}
      {...props}
    >
      <div className="cp-alert-icon">
        <Icon name={defaultIconName} size={18} />
      </div>

      <div className="cp-alert-content">
        {title && <div className="cp-alert-title">{title}</div>}
        <div className="cp-alert-description">{children}</div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="cp-alert-close"
          aria-label="Close alert"
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

export default Alert;
