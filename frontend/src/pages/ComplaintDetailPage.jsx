/**
 * CivicPulse - Complaint Details & Visual Tracking Timeline Page.
 *
 * Displays full inspection details for a citizen complaint:
 * - Reference ID and current status badge
 * - Visual 4-stage lifecycle progress tracker
 * - Chronological status change history with officer remarks and timestamps
 * - Spatial coordinates & municipal ward
 * - Detailed problem description
 * - Attached photo evidence
 */

import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { complaintService } from '../services/complaintService';
import { notificationService } from '../services/notificationService';
import NotificationCenter from '../components/notifications/NotificationCenter';
import {
  Card,
  Button,
  Badge,
  Alert,
  Skeleton,
  Icon,
} from '../components/common';

const BACKEND_HOST = import.meta.env.VITE_BACKEND_HOST || 'http://localhost:8000';

const WORKFLOW_STEPS = [
  { key: 'PENDING', label: 'Submitted', desc: 'Awaiting Review' },
  { key: 'UNDER_REVIEW', label: 'Under Review', desc: 'Municipal Triage' },
  { key: 'IN_PROGRESS', label: 'In Progress', desc: 'Field Engineers Dispatched' },
  { key: 'RESOLVED', label: 'Resolved', desc: 'Verified & Closed' },
];

export function ComplaintDetailPage() {
  const { complaintRef } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadComplaintAndTimeline() {
      if (!complaintRef || !token) return;
      setIsLoading(true);
      setError(null);
      try {
        const [complaintData, timelineData] = await Promise.all([
          complaintService.getComplaintByRef(complaintRef, token),
          notificationService.getTimeline(complaintRef, token).catch(() => null),
        ]);
        setComplaint(complaintData);
        if (timelineData && timelineData.history) {
          setTimeline(timelineData.history);
        }
      } catch (err) {
        setError(err.message || 'Failed to retrieve complaint record.');
      } finally {
        setIsLoading(false);
      }
    }

    loadComplaintAndTimeline();
  }, [complaintRef, token]);

  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    try {
      const d = new Date(isoString);
      return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const getStatusVariant = (status) => {
    switch (status) {
      case 'RESOLVED':
        return 'success';
      case 'IN_PROGRESS':
        return 'primary';
      case 'UNDER_REVIEW':
        return 'info';
      case 'REJECTED':
        return 'danger';
      default:
        return 'warning';
    }
  };

  // Determine current active milestone index (0 to 3)
  const getStepStatus = (stepKey, currentStatus) => {
    if (currentStatus === 'REJECTED') {
      return stepKey === 'PENDING' ? 'completed' : 'rejected';
    }
    const order = ['PENDING', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED'];
    const currentIndex = order.indexOf(currentStatus);
    const stepIndex = order.indexOf(stepKey);

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'active';
    return 'pending';
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-subtle, #f8fafc)',
        padding: '2rem 1rem',
      }}
    >
      <div style={{ maxWidth: '840px', margin: '0 auto' }}>
        {/* Navigation Breadcrumb & Notification Center */}
        <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link
            to="/citizen/dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: 'var(--color-slate-600)',
              fontSize: '0.9rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <span>← Back to Citizen Dashboard</span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <NotificationCenter />
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/citizen/report')}
            >
              + Report Another Issue
            </Button>
          </div>
        </div>

        {/* Loading Skeletons */}
        {isLoading && (
          <Card variant="elevated" style={{ padding: '2rem' }}>
            <Skeleton width="40%" height="28px" style={{ marginBottom: '1rem' }} />
            <Skeleton width="100%" height="20px" style={{ marginBottom: '0.5rem' }} />
            <Skeleton width="80%" height="20px" style={{ marginBottom: '1.5rem' }} />
            <Skeleton width="100%" height="180px" />
          </Card>
        )}

        {/* Error State */}
        {error && (
          <Alert variant="danger" title="Complaint Lookup Error">
            <div>{error}</div>
            <div style={{ marginTop: '0.75rem' }}>
              <Button size="sm" variant="outline" onClick={() => navigate('/citizen/dashboard')}>
                Return to Dashboard
              </Button>
            </div>
          </Alert>
        )}

        {/* Complaint Detail Card */}
        {complaint && !isLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Top Status & Summary Card */}
            <Card variant="elevated" style={{ padding: '2rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  paddingBottom: '1.25rem',
                  borderBottom: '1px solid var(--color-slate-100)',
                  marginBottom: '1.5rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Complaint Reference Identifier
                  </div>
                  <div
                    style={{
                      fontSize: '1.6rem',
                      fontWeight: 800,
                      color: 'var(--color-navy-800)',
                      fontFamily: 'monospace',
                      letterSpacing: '0.04em',
                      marginTop: '0.2rem',
                    }}
                  >
                    {complaint.complaint_id}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <Badge variant={getStatusVariant(complaint.status)} size="md" hasDot>
                    Status: {complaint.status}
                  </Badge>
                  <Badge variant="neutral" size="md">
                    {complaint.category}
                  </Badge>
                </div>
              </div>

              {/* Title & Description */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.75rem' }}>
                  {complaint.title}
                </h1>
                <p
                  style={{
                    color: 'var(--color-slate-700)',
                    fontSize: '0.92rem',
                    lineHeight: 1.65,
                    whiteSpace: 'pre-wrap',
                    backgroundColor: 'var(--color-slate-50)',
                    padding: '1.15rem',
                    borderRadius: '8px',
                    border: '1px solid var(--color-slate-200)',
                  }}
                >
                  {complaint.description}
                </p>
              </div>

              {/* Geographic & Ward Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '1rem',
                  padding: '1.15rem',
                  backgroundColor: 'var(--color-slate-50)',
                  borderRadius: '8px',
                  border: '1px solid var(--color-slate-200)',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Location Address
                  </span>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-slate-800)', marginTop: '0.2rem' }}>
                    {complaint.location}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Municipal Ward
                  </span>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-slate-800)', marginTop: '0.2rem' }}>
                    Ward {complaint.ward_number || 'N/A'} (Bhopal)
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    GPS Coordinates
                  </span>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--color-teal-700)', fontFamily: 'monospace', marginTop: '0.2rem' }}>
                    {complaint.latitude.toFixed(4)}, {complaint.longitude.toFixed(4)}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Submission Date
                  </span>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-slate-800)', marginTop: '0.2rem' }}>
                    {formatDate(complaint.created_at)}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Urgency & Priority
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem' }}>
                    <Badge
                      variant={
                        complaint.priority === 'CRITICAL'
                          ? 'danger'
                          : complaint.priority === 'HIGH'
                          ? 'warning'
                          : complaint.priority === 'MEDIUM'
                          ? 'primary'
                          : 'neutral'
                      }
                      size="sm"
                    >
                      {complaint.priority || 'LOW'}
                    </Badge>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)' }}>
                      Score: {complaint.urgency_score || 25}/100
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--color-slate-400)', fontWeight: 700 }}>
                    Duplicate Status
                  </span>
                  <div style={{ marginTop: '0.2rem' }}>
                    <Badge
                      variant={
                        complaint.duplicate_status === 'CONFIRMED'
                          ? 'danger'
                          : complaint.duplicate_status === 'SUSPECTED'
                          ? 'warning'
                          : complaint.duplicate_status === 'DISMISSED'
                          ? 'success'
                          : 'neutral'
                      }
                      size="sm"
                    >
                      {complaint.duplicate_status || 'NONE'}
                    </Badge>
                    {complaint.duplicate_of_ref && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginLeft: '0.35rem' }}>
                        (Ref: {complaint.duplicate_of_ref})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            {/* Visual Tracking Progress Timeline Card */}
            <Card variant="elevated" style={{ padding: '2rem' }}>
              <div style={{ marginBottom: '1.75rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.25rem' }}>
                  Resolution Progress Timeline
                </h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-slate-500)' }}>
                  Lifecycle stages tracked by Bhopal Municipal Corporation command center
                </p>
              </div>

              {/* 4-Stage Visual Progress Bar */}
              {complaint.status === 'REJECTED' ? (
                <div style={{ marginBottom: '2rem' }}>
                  <Alert variant="danger" title="Grievance Rejected">
                    This grievance has been reviewed and closed by municipal authorities as rejected. Inspect officer remarks in the history below.
                  </Alert>
                </div>
              ) : (
                <div style={{ marginBottom: '2.5rem' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: '0.5rem',
                      position: 'relative',
                    }}
                  >
                    {WORKFLOW_STEPS.map((step, idx) => {
                      const state = getStepStatus(step.key, complaint.status);
                      const isCompleted = state === 'completed';
                      const isActive = state === 'active';

                      return (
                        <div key={step.key} style={{ textAlign: 'center', position: 'relative' }}>
                          {/* Step Circle Indicator */}
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              margin: '0 auto 0.6rem auto',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                              backgroundColor: isCompleted
                                ? 'var(--color-teal-600)'
                                : isActive
                                ? 'var(--color-teal-100)'
                                : 'var(--color-slate-100)',
                              color: isCompleted
                                ? '#ffffff'
                                : isActive
                                ? 'var(--color-teal-800)'
                                : 'var(--color-slate-400)',
                              border: isActive ? '2px solid var(--color-teal-600)' : 'none',
                              boxShadow: isActive ? '0 0 0 4px rgba(13, 148, 136, 0.15)' : 'none',
                              transition: 'all 0.2s ease',
                            }}
                          >
                            {isCompleted ? '✓' : idx + 1}
                          </div>

                          {/* Label */}
                          <div
                            style={{
                              fontWeight: isActive || isCompleted ? 700 : 500,
                              fontSize: '0.82rem',
                              color: isActive
                                ? 'var(--color-teal-900)'
                                : isCompleted
                                ? 'var(--color-slate-800)'
                                : 'var(--color-slate-400)',
                            }}
                          >
                            {step.label}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--color-slate-400)', marginTop: '0.15rem' }}>
                            {step.desc}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Status Change Audit Trail List */}
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '1rem' }}>
                  Status Change Audit Trail
                </h3>

                {timeline.length === 0 ? (
                  <div style={{ padding: '1rem', backgroundColor: 'var(--color-slate-50)', borderRadius: '6px', fontSize: '0.85rem', color: 'var(--color-slate-500)' }}>
                    Initial status logged: PENDING on {formatDate(complaint.created_at)}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {timeline.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '1rem',
                          padding: '0.9rem 1rem',
                          backgroundColor: 'var(--color-slate-50)',
                          borderRadius: '8px',
                          border: '1px solid var(--color-slate-200)',
                        }}
                      >
                        <div style={{ marginTop: '0.15rem' }}>
                          <Badge variant={getStatusVariant(item.to_status)} size="sm">
                            {item.to_status}
                          </Badge>
                        </div>

                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-700)' }}>
                              Changed by: {item.changed_by_name || 'Municipal Authority'}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--color-slate-400)' }}>
                              {formatDate(item.created_at)}
                            </span>
                          </div>

                          {item.remarks && (
                            <div
                              style={{
                                fontSize: '0.82rem',
                                color: 'var(--color-slate-600)',
                                marginTop: '0.35rem',
                                padding: '0.5rem 0.75rem',
                                backgroundColor: '#ffffff',
                                borderRadius: '6px',
                                borderLeft: '3px solid var(--color-teal-500)',
                              }}
                            >
                              <strong>Remarks:</strong> {item.remarks}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            {/* Photo Evidence Card (if attached) */}
            {complaint.image_url && (
              <Card variant="elevated" style={{ padding: '2rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1rem' }}>
                  Attached Photo Evidence
                </h3>
                <div
                  style={{
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: '1px solid var(--color-slate-200)',
                    display: 'inline-block',
                    maxWidth: '100%',
                  }}
                >
                  <img
                    src={`${BACKEND_HOST}${complaint.image_url}`}
                    alt="Complaint evidence"
                    style={{
                      maxHeight: '360px',
                      maxWidth: '100%',
                      display: 'block',
                      objectFit: 'contain',
                      backgroundColor: '#000000',
                    }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.parentElement) {
                        e.currentTarget.parentElement.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--color-slate-400); font-size: 0.9rem;">📷 Photo attachment preview unavailable or expired</div>';
                      }
                    }}
                  />
                </div>
              </Card>
            )}

            {/* Actions Footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '1rem',
                paddingTop: '0.5rem',
              }}
            >
              <Button
                variant="outline"
                size="md"
                onClick={() => navigate('/citizen/dashboard')}
              >
                ← Return to Citizen Dashboard
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/citizen/report')}
              >
                Report Another Issue
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ComplaintDetailPage;
