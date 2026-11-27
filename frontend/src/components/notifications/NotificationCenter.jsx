/**
 * CivicPulse - In-App Notification Center.
 *
 * Provides a notification bell with live unread badge, slide-over drawer,
 * notification item cards with read/unread indicators, and instant navigation
 * to affected complaint timelines.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import { Icon, Badge, Button, Spinner } from '../common';

export function NotificationCenter({ isDarkHeader = false }) {
  const { token, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const drawerRef = useRef(null);

  // Poll or fetch unread count
  const fetchUnreadCount = useCallback(async () => {
    if (!token || !isAuthenticated) return;
    try {
      const count = await notificationService.getUnreadCount(token);
      setUnreadCount(count);
    } catch {
      // Ignore background counter errors
    }
  }, [token, isAuthenticated]);

  // Fetch full notification list
  const fetchNotifications = useCallback(async () => {
    if (!token || !isAuthenticated) return;
    setIsLoading(true);
    try {
      const data = await notificationService.getNotifications(token);
      setNotifications(data);
      // update unread count based on list
      const unread = data.filter((n) => !n.is_read).length;
      setUnreadCount(unread);
    } catch (err) {
      console.warn('Failed to load notifications:', err.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, isAuthenticated]);

  // Initial and periodic fetch
  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  // When drawer opens, load full list
  const toggleDrawer = () => {
    if (!isOpen) {
      fetchNotifications();
    }
    setIsOpen(!isOpen);
  };

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (drawerRef.current && !drawerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Mark single notification as read and optionally navigate
  const handleItemClick = async (notif) => {
    if (!notif.is_read) {
      try {
        await notificationService.markAsRead(notif.id, token);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (e) {
        console.warn('Failed to mark notification read:', e);
      }
    }

    if (notif.complaint_ref) {
      setIsOpen(false);
      navigate(`/citizen/complaints/${notif.complaint_ref}`);
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead(token);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.warn('Failed to mark all as read:', err);
    } finally {
      setMarkingAll(false);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={drawerRef}>
      {/* Notification Bell Button */}
      <button
        type="button"
        onClick={toggleDrawer}
        aria-label="Open notifications"
        style={{
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: '0.45rem',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          color: isDarkHeader ? '#ffffff' : 'var(--color-slate-700)',
          transition: 'all 0.15s ease',
        }}
      >
        <Icon name="bell" size={20} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-danger-500, #ef4444)',
              color: '#ffffff',
              fontSize: '0.68rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `2px solid ${isDarkHeader ? 'var(--color-navy-900)' : '#ffffff'}`,
              animation: 'pulse 2s infinite',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Slide-over Drawer / Dropdown */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '380px',
            maxWidth: '90vw',
            maxHeight: '480px',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            border: '1px solid var(--color-slate-200)',
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '1rem 1.25rem',
              backgroundColor: 'var(--color-slate-50)',
              borderBottom: '1px solid var(--color-slate-200)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <Badge variant="primary" size="sm">
                  {unreadCount} new
                </Badge>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--color-teal-700)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {markingAll ? 'Marking...' : 'Mark all as read'}
              </button>
            )}
          </div>

          {/* List Area */}
          <div
            style={{
              overflowY: 'auto',
              flex: 1,
              maxHeight: '380px',
            }}
          >
            {isLoading ? (
              <div style={{ padding: '2.5rem', textAlign: 'center' }}>
                <Spinner size="md" color="primary" />
                <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', marginTop: '0.5rem' }}>
                  Loading updates...
                </div>
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔕</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-800)' }}>
                  No Notifications Yet
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
                  When your complaints are reviewed or resolved, updates will appear here.
                </div>
              </div>
            ) : (
              <div>
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    role="button"
                    tabIndex={0}
                    style={{
                      padding: '1rem 1.25rem',
                      borderBottom: '1px solid var(--color-slate-100)',
                      backgroundColor: item.is_read ? '#ffffff' : 'var(--color-teal-50, #f0fdfa)',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s ease',
                      position: 'relative',
                    }}
                  >
                    {!item.is_read && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '1.25rem',
                          right: '1.25rem',
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-teal-600)',
                        }}
                      />
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--color-slate-900)' }}>
                        {item.title}
                      </span>
                      {item.complaint_ref && (
                        <Badge variant="neutral" size="sm" style={{ fontSize: '0.68rem' }}>
                          {item.complaint_ref}
                        </Badge>
                      )}
                    </div>

                    <p style={{ fontSize: '0.82rem', color: 'var(--color-slate-600)', lineHeight: 1.45, margin: '0 0 0.4rem 0' }}>
                      {item.message}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--color-slate-400)' }}>
                      <span>{formatDate(item.created_at)}</span>
                      {item.complaint_ref && (
                        <span style={{ color: 'var(--color-teal-700)', fontWeight: 600 }}>
                          View Timeline →
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationCenter;
