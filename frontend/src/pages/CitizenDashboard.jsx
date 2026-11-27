/**
 * CivicPulse - Citizen Dashboard and Profile.
 *
 * Professional civic-tech dashboard for Bhopal citizens providing:
 * 1. Overview metrics (Total, Pending, In-Progress, Resolved) from real backend data.
 * 2. Recent complaints list with status badges and detail view.
 * 3. Quick actions (Report issue, View all, Track status).
 * 4. Citizen Profile management (Edit name, phone, ward; display creation date).
 * 5. Secure password change with verification.
 * 6. Responsive sidebar navigation, loading skeletons, and empty states.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { citizenService } from '../services/citizenService';
import NotificationCenter from '../components/notifications/NotificationCenter';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Alert,
  Modal,
  Icon,
  Spinner,
  Skeleton,
} from '../components/common';

const BHOPAL_WARDS = [
  { value: '23', label: 'Ward 23 - Arera Colony / Habibganj' },
  { value: '45', label: 'Ward 45 - MP Nagar Zone 1 & 2' },
  { value: '12', label: 'Ward 12 - TT Nagar / New Market' },
  { value: '31', label: 'Ward 31 - Kolar Road / Sarvdharm' },
  { value: '54', label: 'Ward 54 - Shahpura / Gulmohar' },
  { value: '7', label: 'Ward 7 - Old City / Royal Market' },
  { value: '62', label: 'Ward 62 - BHEL / Govindpura' },
  { value: '1', label: 'Ward 1 - Bairagarh / Sant Hirdaram Nagar' },
];

export function CitizenDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  // Active navigation tab
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'complaints' | 'profile'

  // Backend data state
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Profile Form state
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phoneNumber: '',
    wardNumber: '23',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  // Password Change state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Modals state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [trackingResult, setTrackingResult] = useState(null);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  // Status Filter for complaints tab
  const [complaintFilter, setComplaintFilter] = useState('ALL');
  const [complaintSearch, setComplaintSearch] = useState('');

  // Fetch overview from backend
  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await citizenService.getOverview(token);
      setDashboardData(data);
      if (data.citizen) {
        setProfileForm({
          fullName: data.citizen.full_name || '',
          phoneNumber: data.citizen.phone_number || '',
          wardNumber: String(data.citizen.ward_number || '23'),
        });
      }
    } catch (err) {
      console.error('Failed to load citizen overview:', err);
      setError(err.message || 'Failed to connect to backend service.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Handle Profile Update
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileSuccess('');
    setProfileError('');

    if (!profileForm.fullName.trim() || profileForm.fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setProfileSaving(true);
    try {
      const updatedUser = await citizenService.updateProfile(
        {
          full_name: profileForm.fullName.trim(),
          phone_number: profileForm.phoneNumber.trim() || null,
          ward_number: parseInt(profileForm.wardNumber, 10),
        },
        token
      );
      setProfileSuccess('Profile details successfully updated.');
      setDashboardData((prev) => (prev ? { ...prev, citizen: updatedUser } : prev));
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (!passwordForm.currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await citizenService.changePassword(
        {
          current_password: passwordForm.currentPassword,
          new_password: passwordForm.newPassword,
        },
        token
      );
      setPasswordSuccess(res.message || 'Password updated successfully.');
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      setPasswordError(err.message || 'Failed to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  // Handle Tracking Search
  const handleTrackSubmit = (e) => {
    e.preventDefault();
    const query = trackingIdInput.trim().toUpperCase();
    if (!query) return;

    // Search in citizen's complaints
    const complaints = dashboardData?.recent_complaints || [];
    const found = complaints.find(
      (c) => c.complaint_id.toUpperCase() === query || String(c.id) === query
    );

    if (found) {
      setTrackingResult(found);
    } else {
      setTrackingResult({
        notFound: true,
        id: query,
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  // Format date helper
  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  // Status badge variant helper
  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'RESOLVED':
        return 'success';
      case 'IN_PROGRESS':
        return 'primary';
      case 'UNDER_REVIEW':
        return 'info';
      case 'REJECTED':
        return 'danger';
      case 'PENDING':
      default:
        return 'warning';
    }
  };

  const stats = dashboardData?.stats || {
    total_complaints: 0,
    pending_complaints: 0,
    in_progress_complaints: 0,
    resolved_complaints: 0,
  };

  const citizen = dashboardData?.citizen || user;
  const complaints = dashboardData?.recent_complaints || [];

  // Filtered complaints
  const filteredComplaints = complaints.filter((c) => {
    const matchesFilter =
      complaintFilter === 'ALL' || c.status.toUpperCase() === complaintFilter;
    const matchesSearch =
      !complaintSearch ||
      c.title.toLowerCase().includes(complaintSearch.toLowerCase()) ||
      c.complaint_id.toLowerCase().includes(complaintSearch.toLowerCase()) ||
      c.location.toLowerCase().includes(complaintSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 1. Top Portal Header */}
      <header
        style={{
          height: '64px',
          backgroundColor: 'var(--color-navy-900)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              textDecoration: 'none',
              color: '#ffffff',
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="check-circle" size={18} color="var(--color-teal-400)" />
            </span>
            <span style={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>
              Civic<span style={{ color: 'var(--color-teal-400)' }}>Pulse</span>
            </span>
          </Link>

          <span style={{ color: 'var(--color-slate-600)' }}>|</span>

          <Badge variant="primary" size="sm">
            Ward {citizen?.ward_number || 23} · Bhopal
          </Badge>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <NotificationCenter />
          <span style={{ fontSize: '0.85rem', color: 'var(--color-slate-300)' }}>
            {citizen?.full_name || 'Citizen'}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleLogout}
            style={{ color: 'white', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            Sign Out
          </Button>
        </div>
      </header>

      {/* 2. Main Dashboard Layout */}
      <div className="cp-dashboard-layout">
        {/* Responsive Sidebar */}
        <aside className="cp-dashboard-sidebar">
          {/* User Profile Mini Block */}
          <div className="cp-sidebar-user">
            <div className="cp-sidebar-avatar">
              {(citizen?.full_name || 'C')[0].toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  color: 'var(--color-slate-900)',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {citizen?.full_name || 'Citizen User'}
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-slate-500)',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {citizen?.email}
              </div>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="cp-sidebar-nav" aria-label="Citizen Portal Navigation">
            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <Icon name="chart" size={18} />
              <span>Dashboard Overview</span>
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'complaints' ? 'active' : ''}`}
              onClick={() => setActiveTab('complaints')}
            >
              <Icon name="layers" size={18} />
              <span>My Complaints</span>
              {complaints.length > 0 && (
                <Badge
                  variant="neutral"
                  size="sm"
                  style={{ marginLeft: 'auto', fontSize: '0.7rem' }}
                >
                  {complaints.length}
                </Badge>
              )}
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Icon name="check-circle" size={18} />
              <span>Profile & Security</span>
            </button>
          </nav>

          {/* Sidebar Footer Link */}
          <div className="cp-sidebar-footer">
            <Link
              to="/"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.82rem',
                color: 'var(--color-slate-500)',
                textDecoration: 'none',
              }}
            >
              <span>← Return to Public Portal</span>
            </Link>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="cp-dashboard-main">
          {/* Error Banner */}
          {error && (
            <Alert
              variant="danger"
              title="Connection Warning"
              style={{ marginBottom: '1.5rem' }}
            >
              <div>{error}</div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchOverview}
                style={{ marginTop: '0.5rem' }}
              >
                Retry Fetching
              </Button>
            </Alert>
          )}

          {/* Loading Skeletons */}
          {isLoading && !dashboardData ? (
            <div>
              <div style={{ marginBottom: '1.5rem' }}>
                <Skeleton width="40%" height="28px" style={{ marginBottom: '0.5rem' }} />
                <Skeleton width="60%" height="18px" />
              </div>
              <div className="cp-stats-grid">
                <Skeleton height="96px" />
                <Skeleton height="96px" />
                <Skeleton height="96px" />
                <Skeleton height="96px" />
              </div>
              <Skeleton height="200px" style={{ marginTop: '2rem' }} />
            </div>
          ) : (
            <>
              {/* -------------------------------------------------------------
                  TAB 1: DASHBOARD OVERVIEW
                  ------------------------------------------------------------- */}
              {activeTab === 'overview' && (
                <div>
                  {/* Welcome Message */}
                  <div style={{ marginBottom: '1.75rem' }}>
                    <h1
                      style={{
                        fontSize: '1.75rem',
                        fontWeight: 700,
                        color: 'var(--color-slate-900)',
                        marginBottom: '0.35rem',
                      }}
                    >
                      Welcome, {citizen?.full_name}!
                    </h1>
                    <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                      Here is the live status of your civic complaints and municipal redressals in Bhopal.
                    </p>
                  </div>

                  {/* 1. Stat Cards Grid (Real dynamic backend metrics) */}
                  <div className="cp-stats-grid">
                    {/* Total Complaints */}
                    <div className="cp-stat-card">
                      <div
                        className="cp-stat-icon-wrap"
                        style={{
                          backgroundColor: 'var(--color-teal-50)',
                          color: 'var(--color-teal-700)',
                        }}
                      >
                        <Icon name="layers" size={24} />
                      </div>
                      <div>
                        <div className="cp-stat-val">{stats.total_complaints}</div>
                        <div className="cp-stat-lbl">Total Submitted</div>
                      </div>
                    </div>

                    {/* Pending Complaints */}
                    <div className="cp-stat-card">
                      <div
                        className="cp-stat-icon-wrap"
                        style={{
                          backgroundColor: 'var(--color-warning-50, #fffbeb)',
                          color: 'var(--color-warning-600, #d97706)',
                        }}
                      >
                        <Icon name="clock" size={24} />
                      </div>
                      <div>
                        <div className="cp-stat-val">{stats.pending_complaints}</div>
                        <div className="cp-stat-lbl">Pending Review</div>
                      </div>
                    </div>

                    {/* In-Progress Complaints */}
                    <div className="cp-stat-card">
                      <div
                        className="cp-stat-icon-wrap"
                        style={{
                          backgroundColor: 'var(--color-navy-50, #f0fdf4)',
                          color: 'var(--color-navy-700, #0369a1)',
                        }}
                      >
                        <Icon name="road" size={24} />
                      </div>
                      <div>
                        <div className="cp-stat-val">{stats.in_progress_complaints}</div>
                        <div className="cp-stat-lbl">In Progress</div>
                      </div>
                    </div>

                    {/* Resolved Complaints */}
                    <div className="cp-stat-card">
                      <div
                        className="cp-stat-icon-wrap"
                        style={{
                          backgroundColor: 'var(--color-success-50, #f0fdf4)',
                          color: 'var(--color-success-600, #16a34a)',
                        }}
                      >
                        <Icon name="check-circle" size={24} />
                      </div>
                      <div>
                        <div className="cp-stat-val">{stats.resolved_complaints}</div>
                        <div className="cp-stat-lbl">Resolved Issues</div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Quick Actions Strip */}
                  <div style={{ marginBottom: '2rem' }}>
                    <h2
                      style={{
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        color: 'var(--color-slate-900)',
                        marginBottom: '0.85rem',
                      }}
                    >
                      Quick Actions
                    </h2>

                    <div className="cp-quick-actions-strip">
                      {/* Action 1: Report New Issue */}
                      <div
                        className="cp-quick-action-card"
                        onClick={() => navigate('/citizen/report')}
                        role="button"
                        tabIndex={0}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <span
                            style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '8px',
                              backgroundColor: 'var(--color-teal-100)',
                              color: 'var(--color-teal-800)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            📍
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                              Report New Issue
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                              GPS location & photo evidence
                            </div>
                          </div>
                        </div>
                        <Icon name="arrow-right" size={16} color="var(--color-teal-600)" />
                      </div>

                      {/* Action 2: View All Complaints */}
                      <div
                        className="cp-quick-action-card"
                        onClick={() => setActiveTab('complaints')}
                        role="button"
                        tabIndex={0}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <span
                            style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '8px',
                              backgroundColor: 'var(--color-slate-100)',
                              color: 'var(--color-slate-800)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            📋
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                              View All Complaints
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                              Filter & audit timeline
                            </div>
                          </div>
                        </div>
                        <Icon name="arrow-right" size={16} color="var(--color-slate-400)" />
                      </div>

                      {/* Action 3: Track Complaint Status */}
                      <div
                        className="cp-quick-action-card"
                        onClick={() => setTrackModalOpen(true)}
                        role="button"
                        tabIndex={0}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <span
                            style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '8px',
                              backgroundColor: 'var(--color-navy-100, #e0f2fe)',
                              color: 'var(--color-navy-800, #075985)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            🔍
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                              Track Complaint Status
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                              Look up by complaint ID
                            </div>
                          </div>
                        </div>
                        <Icon name="arrow-right" size={16} color="var(--color-navy-600)" />
                      </div>
                    </div>
                  </div>

                  {/* 3. Recent Complaints Section */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '1rem',
                      }}
                    >
                      <h2
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 700,
                          color: 'var(--color-slate-900)',
                        }}
                      >
                        Recent Complaints
                      </h2>
                      {complaints.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setActiveTab('complaints')}
                        >
                          View All ({complaints.length})
                        </Button>
                      )}
                    </div>

                    {complaints.length === 0 ? (
                      <div className="cp-empty-state-box">
                        <div className="cp-empty-icon">📭</div>
                        <h3
                          style={{
                            fontSize: '1.15rem',
                            fontWeight: 700,
                            color: 'var(--color-slate-800)',
                            marginBottom: '0.4rem',
                          }}
                        >
                          No Complaints Filed Yet
                        </h3>
                        <p
                          style={{
                            color: 'var(--color-slate-500)',
                            fontSize: '0.9rem',
                            maxWidth: '440px',
                            margin: '0 auto 1.5rem auto',
                            lineHeight: 1.5,
                          }}
                        >
                          You have not submitted any complaints yet. Notice a pothole, garbage overflow, or broken streetlight in your ward? Submit your first report to notify municipal field engineers.
                        </p>
                        <Button
                          variant="primary"
                          size="md"
                          onClick={() => navigate('/citizen/report')}
                          iconLeft={<Icon name="arrow-right" size={14} />}
                        >
                          Report a Problem in Bhopal
                        </Button>
                      </div>
                    ) : (
                      <Card variant="bordered" style={{ padding: 0 }}>
                        <div className="cp-table-responsive">
                          <table className="cp-dashboard-table">
                            <thead>
                              <tr>
                                <th>Complaint ID</th>
                                <th>Category</th>
                                <th>Location</th>
                                <th>Date Filed</th>
                                <th>Current Status</th>
                                <th>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {complaints.slice(0, 5).map((item) => (
                                <tr key={item.id}>
                                  <td style={{ fontWeight: 700, color: 'var(--color-navy-700)' }}>
                                    {item.complaint_id}
                                  </td>
                                  <td>{item.category}</td>
                                  <td>{item.location}</td>
                                  <td>{formatDate(item.created_at)}</td>
                                  <td>
                                    <Badge
                                      variant={getStatusBadgeVariant(item.status)}
                                      size="sm"
                                    >
                                      {item.status}
                                    </Badge>
                                  </td>
                                  <td>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => navigate(`/citizen/complaints/${item.complaint_id}`)}
                                    >
                                      View Details
                                    </Button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </Card>
                    )}
                  </div>
                </div>
              )}

              {/* -------------------------------------------------------------
                  TAB 2: ALL COMPLAINTS
                  ------------------------------------------------------------- */}
              {activeTab === 'complaints' && (
                <div>
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h1
                      style={{
                        fontSize: '1.75rem',
                        fontWeight: 700,
                        color: 'var(--color-slate-900)',
                        marginBottom: '0.35rem',
                      }}
                    >
                      My Grievance History
                    </h1>
                    <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                      All civic issues submitted under your account across Bhopal Municipal Corporation wards.
                    </p>
                  </div>

                  {/* Filter & Search Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '1rem',
                      marginBottom: '1.25rem',
                    }}
                  >
                    {/* Status Filters */}
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {['ALL', 'PENDING', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map((filterVal) => (
                        <Button
                          key={filterVal}
                          size="sm"
                          variant={complaintFilter === filterVal ? 'primary' : 'outline'}
                          onClick={() => setComplaintFilter(filterVal)}
                        >
                          {filterVal.replace('_', ' ')}
                        </Button>
                      ))}
                    </div>

                    {/* Search Input */}
                    <div style={{ width: '260px' }}>
                      <Input
                        placeholder="Search ID, location, title..."
                        value={complaintSearch}
                        onChange={(e) => setComplaintSearch(e.target.value)}
                        fullWidth
                      />
                    </div>
                  </div>

                  {/* Complaints Table or Empty */}
                  {filteredComplaints.length === 0 ? (
                    <div className="cp-empty-state-box">
                      <div className="cp-empty-icon">📂</div>
                      <h3
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 700,
                          color: 'var(--color-slate-800)',
                          marginBottom: '0.4rem',
                        }}
                      >
                        No Matching Complaints Found
                      </h3>
                      <p
                        style={{
                          color: 'var(--color-slate-500)',
                          fontSize: '0.9rem',
                          maxWidth: '400px',
                          margin: '0 auto 1.5rem auto',
                        }}
                      >
                        {complaints.length === 0
                          ? 'You have not submitted any complaints yet.'
                          : 'No complaints match your current search or status filter.'}
                      </p>
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => navigate('/citizen/report')}
                      >
                        Report a New Issue
                      </Button>
                    </div>
                  ) : (
                    <Card variant="bordered" style={{ padding: 0 }}>
                      <div className="cp-table-responsive">
                        <table className="cp-dashboard-table">
                          <thead>
                            <tr>
                              <th>Complaint ID</th>
                              <th>Issue Title</th>
                              <th>Category</th>
                              <th>Location / Ward</th>
                              <th>Date Filed</th>
                              <th>Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredComplaints.map((item) => (
                              <tr key={item.id}>
                                <td style={{ fontWeight: 700, color: 'var(--color-navy-700)' }}>
                                  {item.complaint_id}
                                </td>
                                <td style={{ fontWeight: 600 }}>{item.title}</td>
                                <td>{item.category}</td>
                                <td>{item.location}</td>
                                <td>{formatDate(item.created_at)}</td>
                                <td>
                                  <Badge
                                    variant={getStatusBadgeVariant(item.status)}
                                    size="sm"
                                  >
                                    {item.status}
                                  </Badge>
                                </td>
                                <td>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => navigate(`/citizen/complaints/${item.complaint_id}`)}
                                  >
                                    View
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* -------------------------------------------------------------
                  TAB 3: CITIZEN PROFILE & SECURITY
                  ------------------------------------------------------------- */}
              {activeTab === 'profile' && (
                <div>
                  <div style={{ marginBottom: '1.75rem' }}>
                    <h1
                      style={{
                        fontSize: '1.75rem',
                        fontWeight: 700,
                        color: 'var(--color-slate-900)',
                        marginBottom: '0.35rem',
                      }}
                    >
                      Citizen Profile & Security
                    </h1>
                    <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                      Manage your personal details, residential ward assignment, and login credentials.
                    </p>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
                      gap: '1.5rem',
                    }}
                  >
                    {/* Card 1: Personal & Ward Details */}
                    <Card variant="elevated" style={{ padding: '1.75rem' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          marginBottom: '1.25rem',
                          paddingBottom: '1rem',
                          borderBottom: '1px solid var(--color-slate-100)',
                        }}
                      >
                        <span style={{ fontSize: '1.4rem' }}>👤</span>
                        <div>
                          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)' }}>
                            Personal Information
                          </h2>
                          <p style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                            Used for ward routing and complaint updates
                          </p>
                        </div>
                      </div>

                      {profileSuccess && (
                        <Alert variant="success" style={{ marginBottom: '1rem' }}>
                          {profileSuccess}
                        </Alert>
                      )}
                      {profileError && (
                        <Alert variant="danger" style={{ marginBottom: '1rem' }}>
                          {profileError}
                        </Alert>
                      )}

                      <form onSubmit={handleProfileSubmit}>
                        <div style={{ marginBottom: '1.2rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Full Name
                          </label>
                          <Input
                            value={profileForm.fullName}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, fullName: e.target.value })
                            }
                            placeholder="Your full legal or citizen name"
                            fullWidth
                          />
                        </div>

                        <div style={{ marginBottom: '1.2rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Email Address (Primary Identifier)
                          </label>
                          <Input
                            value={citizen?.email || ''}
                            disabled
                            fullWidth
                            style={{ backgroundColor: 'var(--color-slate-50)', color: 'var(--color-slate-500)' }}
                          />
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)', marginTop: '0.2rem', display: 'block' }}>
                            Email address is verified and permanently linked to your citizen account.
                          </span>
                        </div>

                        <div style={{ marginBottom: '1.2rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Contact Phone Number
                          </label>
                          <Input
                            value={profileForm.phoneNumber}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, phoneNumber: e.target.value })
                            }
                            placeholder="+91 94250 00000"
                            fullWidth
                          />
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Residential Municipal Ward
                          </label>
                          <Select
                            value={profileForm.wardNumber}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, wardNumber: e.target.value })
                            }
                            options={BHOPAL_WARDS}
                            fullWidth
                          />
                        </div>

                        {/* Metadata Footer */}
                        <div
                          style={{
                            padding: '0.75rem 0',
                            marginBottom: '1.25rem',
                            borderTop: '1px solid var(--color-slate-100)',
                            fontSize: '0.82rem',
                            color: 'var(--color-slate-500)',
                            display: 'flex',
                            justifyContent: 'space-between',
                          }}
                        >
                          <span>Member Since:</span>
                          <span style={{ fontWeight: 600, color: 'var(--color-slate-700)' }}>
                            {formatDate(citizen?.created_at)}
                          </span>
                        </div>

                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          isLoading={profileSaving}
                          fullWidth
                        >
                          Save Profile Changes
                        </Button>
                      </form>
                    </Card>

                    {/* Card 2: Security & Password Change */}
                    <Card variant="elevated" style={{ padding: '1.75rem' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          marginBottom: '1.25rem',
                          paddingBottom: '1rem',
                          borderBottom: '1px solid var(--color-slate-100)',
                        }}
                      >
                        <span style={{ fontSize: '1.4rem' }}>🔒</span>
                        <div>
                          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)' }}>
                            Change Password
                          </h2>
                          <p style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                            Securely update your account credentials
                          </p>
                        </div>
                      </div>

                      {passwordSuccess && (
                        <Alert variant="success" style={{ marginBottom: '1rem' }}>
                          {passwordSuccess}
                        </Alert>
                      )}
                      {passwordError && (
                        <Alert variant="danger" style={{ marginBottom: '1rem' }}>
                          {passwordError}
                        </Alert>
                      )}

                      <form onSubmit={handlePasswordSubmit}>
                        <div style={{ marginBottom: '1.2rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Current Password
                          </label>
                          <Input
                            type="password"
                            placeholder="Enter existing password"
                            value={passwordForm.currentPassword}
                            onChange={(e) =>
                              setPasswordForm({
                                ...passwordForm,
                                currentPassword: e.target.value,
                              })
                            }
                            fullWidth
                            autoComplete="current-password"
                          />
                        </div>

                        <div style={{ marginBottom: '1.2rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            New Password (min 8 characters)
                          </label>
                          <Input
                            type="password"
                            placeholder="Create a strong new password"
                            value={passwordForm.newPassword}
                            onChange={(e) =>
                              setPasswordForm({
                                ...passwordForm,
                                newPassword: e.target.value,
                              })
                            }
                            fullWidth
                            autoComplete="new-password"
                          />
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              color: 'var(--color-slate-700)',
                              marginBottom: '0.35rem',
                            }}
                          >
                            Confirm New Password
                          </label>
                          <Input
                            type="password"
                            placeholder="Re-enter new password"
                            value={passwordForm.confirmPassword}
                            onChange={(e) =>
                              setPasswordForm({
                                ...passwordForm,
                                confirmPassword: e.target.value,
                              })
                            }
                            fullWidth
                            autoComplete="new-password"
                          />
                        </div>

                        <div
                          style={{
                            backgroundColor: 'var(--color-slate-50)',
                            padding: '0.75rem',
                            borderRadius: '6px',
                            marginBottom: '1.5rem',
                            fontSize: '0.78rem',
                            color: 'var(--color-slate-600)',
                          }}
                        >
                          <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
                            Password Requirements:
                          </div>
                          <div>• Minimum 8 characters in length</div>
                          <div>• Salted with bcrypt (12 rounds) on the backend</div>
                        </div>

                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          isLoading={passwordSaving}
                          fullWidth
                        >
                          Update Account Password
                        </Button>
                      </form>
                    </Card>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* -------------------------------------------------------------
          MODALS
          ------------------------------------------------------------- */}
      {/* 1. Report Issue Workflow Info Modal */}
      <Modal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Grievance Submission Module"
        footer={
          <Button variant="primary" size="md" onClick={() => setReportModalOpen(false)}>
            Got it
          </Button>
        }
      >
        <div style={{ marginBottom: '1rem' }}>
          <Badge variant="primary" size="sm" style={{ marginBottom: '0.75rem' }}>
            Part 9 Feature
          </Badge>
          <p style={{ color: 'var(--color-slate-600)', lineHeight: 1.6 }}>
            The multi-step citizen reporting workflow featuring Leaflet GPS location picker, automated Bhopal PostGIS boundary ward routing, and camera photo proof attachment will be activated in upcoming phases.
          </p>
        </div>
        <Alert variant="info" title="Current Capability">
          Your citizen account is verified with assigned Ward {citizen?.ward_number || 23}. All future grievances filed will automatically route to the corresponding Bhopal Municipal Corporation field engineers.
        </Alert>
      </Modal>

      {/* 2. Track Complaint Status Modal */}
      <Modal
        isOpen={trackModalOpen}
        onClose={() => {
          setTrackModalOpen(false);
          setTrackingResult(null);
          setTrackingIdInput('');
        }}
        title="Track Complaint Status"
        footer={
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setTrackModalOpen(false);
              setTrackingResult(null);
              setTrackingIdInput('');
            }}
          >
            Close
          </Button>
        }
      >
        <form onSubmit={handleTrackSubmit} style={{ marginBottom: '1.25rem' }}>
          <label
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--color-slate-700)',
              marginBottom: '0.4rem',
            }}
          >
            Enter Complaint ID
          </label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Input
              placeholder="e.g. CP-2026-0012 or 1"
              value={trackingIdInput}
              onChange={(e) => setTrackingIdInput(e.target.value)}
              fullWidth
            />
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
          </div>
        </form>

        {trackingResult && (
          <div>
            {trackingResult.notFound ? (
              <Alert variant="warning" title="No Record Found">
                No complaint matching identifier "{trackingResult.id}" was found in your citizen account. Check the ID and try again.
              </Alert>
            ) : (
              <Card variant="bordered" style={{ padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 700 }}>{trackingResult.complaint_id}</span>
                  <Badge variant={getStatusBadgeVariant(trackingResult.status)} size="sm">
                    {trackingResult.status}
                  </Badge>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>
                  {trackingResult.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
                  Location: {trackingResult.location} (Ward {trackingResult.ward_number})
                </div>
                <div style={{ marginTop: '0.85rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setTrackModalOpen(false);
                      navigate(`/citizen/complaints/${trackingResult.complaint_id}`);
                    }}
                  >
                    Open Visual Tracking Timeline &rarr;
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}
      </Modal>

      {/* 3. Single Complaint Details Modal */}
      {selectedComplaint && (
        <Modal
          isOpen={!!selectedComplaint}
          onClose={() => setSelectedComplaint(null)}
          title={`Complaint Details - ${selectedComplaint.complaint_id}`}
          footer={
            <Button variant="primary" size="md" onClick={() => setSelectedComplaint(null)}>
              Close
            </Button>
          }
        >
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)' }}>
                {selectedComplaint.title}
              </span>
              <Badge variant="primary" size="sm">
                {selectedComplaint.status}
              </Badge>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Category:</span>
                <span style={{ fontWeight: 600 }}>{selectedComplaint.category}</span>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Ward Number:</span>
                <span style={{ fontWeight: 600 }}>Ward {selectedComplaint.ward_number}</span>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Location:</span>
                <span style={{ fontWeight: 600 }}>{selectedComplaint.location}</span>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Date Filed:</span>
                <span style={{ fontWeight: 600 }}>{formatDate(selectedComplaint.created_at)}</span>
              </div>
            </div>

            {selectedComplaint.description && (
              <div style={{ marginTop: '0.75rem' }}>
                <span style={{ color: 'var(--color-slate-400)', display: 'block', fontSize: '0.82rem' }}>Description:</span>
                <p style={{ color: 'var(--color-slate-700)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
                  {selectedComplaint.description}
                </p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

export default CitizenDashboard;
