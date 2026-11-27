import React from 'react';

/**
 * Reusable Card container component.
 */
export function Card({
  children,
  isInteractive = false,
  className = '',
  ...props
}) {
  return (
    <div
      className={`cp-card ${isInteractive ? 'cp-card-interactive' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', ...props }) {
  return (
    <div className={`cp-card-header ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '', ...props }) {
  return (
    <h3 className={`cp-card-title ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '', ...props }) {
  return (
    <p className={`cp-card-description ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ children, className = '', ...props }) {
  return (
    <div className={`cp-card-content ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '', ...props }) {
  return (
    <div className={`cp-card-footer ${className}`} {...props}>
      {children}
    </div>
  );
}

/**
 * StatCard component for KPI and telemetry metrics.
 */
export function StatCard({
  label,
  value,
  meta,
  icon,
  badge,
  className = '',
  ...props
}) {
  return (
    <div className={`cp-stat-card ${className}`} {...props}>
      <div className="cp-flex cp-items-center cp-justify-between">
        <div className="cp-stat-label">{label}</div>
        {icon && <span className="cp-stat-icon">{icon}</span>}
      </div>
      <div className="cp-stat-value">{value}</div>
      <div className="cp-flex cp-items-center cp-justify-between">
        {meta && <div className="cp-stat-meta">{meta}</div>}
        {badge && <div>{badge}</div>}
      </div>
    </div>
  );
}

export default Card;
