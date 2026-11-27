import React, { useEffect } from 'react';
import Icon from './Icon';

/**
 * Reusable accessible Modal dialog component.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className = '',
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  return (
    <div
      className="cp-modal-backdrop"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cp-modal-title"
    >
      <div className={`cp-modal ${className}`}>
        <div className="cp-modal-header">
          <h2 id="cp-modal-title" className="cp-modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="cp-alert-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="cp-modal-body">{children}</div>

        {footer && <div className="cp-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export default Modal;
