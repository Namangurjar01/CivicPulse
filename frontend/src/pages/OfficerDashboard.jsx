/**
 * CivicPulse - Officer Dashboard and Complaint Management System.
 *
 * Dedicated operations console for Bhopal Municipal Corporation field engineers to:
 * 1. View assigned grievance metrics across all lifecycle statuses.
 * 2. Search, filter, sort, and paginate assigned complaints queue.
 * 3. Inspect full complaint details, location GPS coordinates, and photo evidence.
 * 4. Transition statuses (PENDING -> UNDER_REVIEW -> IN_PROGRESS -> RESOLVED / REJECTED).
 * 5. Add officer remarks, require mandatory rejection reasons, and log resolution notes.
 * 6. Audit chronological lifecycle history and emit real-time citizen notifications.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { officerService } from '../services/officerService';
import NotificationCenter from '../components/notifications/NotificationCenter';
import CityMap from '../components/maps/CityMap';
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

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending Triage' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const BACKEND_HOST = import.meta.env.VITE_BACKEND_HOST || (import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, '') : 'http://localhost:8000');
const formatImageUrl = (url) => (!url ? '' : url.startsWith('http') ? url : `${BACKEND_HOST}${url}`);

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'Pothole', label: 'Pothole' },
  { value: 'Garbage', label: 'Garbage Overflow' },
  { value: 'Broken Streetlight', label: 'Broken Streetlight' },
  { value: 'Water Leakage', label: 'Water Leakage' },
  { value: 'Drainage', label: 'Drainage & Sewage' },
  { value: 'Other', label: 'Other Municipal Issues' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
];

const PRIORITY_OPTIONS = [
  { value: 'ALL', label: 'All Priorities' },
  { value: 'CRITICAL', label: '🚨 Critical (80-100)' },
  { value: 'HIGH', label: '⚠️ High (60-79)' },
  { value: 'MEDIUM', label: 'Medium (30-59)' },
  { value: 'LOW', label: 'Low (0-29)' },
];

export function OfficerDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  // Active navigation tab
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'complaints' | 'profile'

  // Overview backend data
  const [overviewData, setOverviewData] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(null);

  // Complaints list state
  const [complaintsData, setComplaintsData] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [complaintsLoading, setComplaintsLoading] = useState(false);
  const [complaintsError, setComplaintsError] = useState(null);

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  // Selected complaint for Detail & Status Update Modal
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [timelineData, setTimelineData] = useState(null);

  // Status update form state
  const [updateStatus, setUpdateStatus] = useState('');
  const [updateRemarks, setUpdateRemarks] = useState('');
  const [updateResolutionNotes, setUpdateResolutionNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [updateError, setUpdateError] = useState('');

  // 1. Fetch Overview Data
  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await officerService.getOverview(token);
      setOverviewData(data);
    } catch (err) {
      console.error('Failed to load officer overview:', err);
      setOverviewError(err.message || 'Failed to connect to backend service.');
    } finally {
      setOverviewLoading(false);
    }
  }, [token]);

  // 2. Fetch Complaints Queue
  const fetchComplaints = useCallback(async () => {
    if (!token) return;
    setComplaintsLoading(true);
    setComplaintsError(null);
    try {
      const data = await officerService.getComplaints(
        {
          search: searchTerm,
          category: categoryFilter,
          status: statusFilter,
          priority: priorityFilter,
          sort: sortOrder,
          page: currentPage,
          pageSize: 10,
        },
        token
      );
      setComplaintsData(data);
    } catch (err) {
      console.error('Failed to load assigned complaints:', err);
      setComplaintsError(err.message || 'Failed to load assigned complaints.');
    } finally {
      setComplaintsLoading(false);
    }
  }, [token, searchTerm, categoryFilter, statusFilter, priorityFilter, sortOrder, currentPage]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (activeTab === 'complaints') {
      fetchComplaints();
    }
  }, [activeTab, fetchComplaints]);

  // Handle Search Submit
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchComplaints();
  };

  // Open Complaint Detail & Status Modal
  const handleOpenDetail = async (complaintRef) => {
    setDetailLoading(true);
    setUpdateSuccess('');
    setUpdateError('');
    try {
      const detail = await officerService.getComplaintDetail(complaintRef, token);
      setSelectedComplaint(detail);
      setUpdateStatus(detail.status);
      setUpdateRemarks('');
      setUpdateResolutionNotes(detail.resolution_notes || '');

      // Also fetch timeline history
      try {
        const tl = await officerService.getComplaintTimeline(complaintRef, token);
        setTimelineData(tl);
      } catch (e) {
        console.warn('Could not fetch timeline:', e);
        setTimelineData(null);
      }
    } catch (err) {
      alert(err.message || 'Failed to load complaint details.');
    } finally {
      setDetailLoading(false);
    }
  };

  // Handle Status Update Submit
  const handleStatusUpdateSubmit = async (e) => {
    e.preventDefault();
    setUpdateSuccess('');
    setUpdateError('');

    if (updateStatus === 'REJECTED' && (!updateRemarks || !updateRemarks.trim())) {
      setUpdateError('A clear, mandatory rejection reason must be provided when rejecting a complaint.');
      return;
    }

    setIsUpdating(true);
    try {
      const payload = {
        status: updateStatus,
        remarks: updateRemarks.trim() || undefined,
        resolution_notes: updateStatus === 'RESOLVED' ? updateResolutionNotes.trim() : undefined,
      };

      const updated = await officerService.updateStatus(selectedComplaint.complaint_id, payload, token);
      setUpdateSuccess(`Complaint ${updated.complaint_id} status updated to ${updated.status} successfully.`);
      setSelectedComplaint(updated);

      // Refresh timeline
      try {
        const tl = await officerService.getComplaintTimeline(updated.complaint_id, token);
        setTimelineData(tl);
      } catch (err) {
        console.warn('Failed to refresh timeline:', err);
      }

      // Refresh background datasets
      fetchOverview();
      if (activeTab === 'complaints') {
        fetchComplaints();
      }
    } catch (err) {
      console.error('Status update failed:', err);
      setUpdateError(err.message || 'Failed to update complaint status.');
    } finally {
      setIsUpdating(false);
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
        hour: '2-digit',
        minute: '2-digit',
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

  const officer = overviewData?.officer || user;
  const stats = overviewData?.stats || {
    total_assigned: 0,
    pending: 0,
    under_review: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
  };
  const recentComplaints = overviewData?.recent_assigned_complaints || [];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-bg-subtle)' }}>
      {/* -------------------------------------------------------------
          1. TOP OPERATIONS CONSOLE HEADER
          ------------------------------------------------------------- */}
      <header
        style={{
          height: '64px',
          backgroundColor: 'var(--color-navy-950, #090d16)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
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
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="road" size={20} color="var(--color-teal-400)" />
            </span>
            <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
              Civic<span style={{ color: 'var(--color-teal-400)' }}>Pulse</span>
            </span>
          </Link>

          <span style={{ color: 'var(--color-slate-600)' }}>|</span>

          <Badge variant="primary" size="sm" style={{ fontWeight: 700 }}>
            Field Operations Console · Ward {officer?.ward_number || 45} Bhopal
          </Badge>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <NotificationCenter />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#ffffff' }}>
              {officer?.full_name || 'Field Officer'}
            </span>
            <span style={{ fontSize: '0.72rem', color: 'var(--color-slate-400)' }}>
              {officer?.department || 'Public Works Department'}
            </span>
          </div>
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

      {/* -------------------------------------------------------------
          2. MAIN LAYOUT: SIDEBAR + CONTENT
          ------------------------------------------------------------- */}
      <div className="cp-dashboard-layout">
        {/* Sidebar */}
        <aside className="cp-dashboard-sidebar">
          {/* Officer Identity Card */}
          <div className="cp-sidebar-user">
            <div
              className="cp-sidebar-avatar"
              style={{ backgroundColor: 'var(--color-navy-800)', color: 'var(--color-teal-400)' }}
            >
              {(officer?.full_name || 'O')[0].toUpperCase()}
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
                {officer?.full_name}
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
                {officer?.email}
              </div>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="cp-sidebar-nav" aria-label="Officer Console Navigation">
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
              onClick={() => {
                setActiveTab('complaints');
                fetchComplaints();
              }}
            >
              <Icon name="layers" size={18} />
              <span>Assigned Complaints</span>
              {stats.total_assigned > 0 && (
                <Badge
                  variant="primary"
                  size="sm"
                  style={{ marginLeft: 'auto', fontSize: '0.72rem' }}
                >
                  {stats.total_assigned}
                </Badge>
              )}
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'map' ? 'active' : ''}`}
              onClick={() => setActiveTab('map')}
            >
              <Icon name="map-pin" size={18} />
              <span>Operations Map</span>
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Icon name="user" size={18} />
              <span>Officer Profile</span>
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
              <Icon name="arrow-right" size={14} />
              <span>CivicPulse Public Portal</span>
            </Link>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="cp-dashboard-main">
          {/* -------------------------------------------------------------
              TAB 1: DASHBOARD OVERVIEW
              ------------------------------------------------------------- */}
          {activeTab === 'overview' && (
            <div>
              {/* Welcome Section */}
              <div
                style={{
                  background: 'linear-gradient(135deg, var(--color-navy-900) 0%, var(--color-navy-800) 100%)',
                  borderRadius: 'var(--radius-lg)',
                  color: 'white',
                  padding: '1.75rem 2rem',
                  marginBottom: '2rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1.5rem',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.12)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <span
                      style={{
                        backgroundColor: 'rgba(20, 184, 166, 0.2)',
                        color: 'var(--color-teal-300)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '4px',
                      }}
                    >
                      AUTHORIZED FIELD ENGINEER
                    </span>
                    <span style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
                      Ward {officer?.ward_number || 45} (MP Nagar Zone)
                    </span>
                  </div>
                  <h1 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                    Welcome, {officer?.full_name}
                  </h1>
                  <p style={{ margin: '0.5rem 0 0 0', color: 'var(--color-slate-300)', fontSize: '0.92rem', maxWidth: '600px' }}>
                    Review citizen grievances, coordinate on-site repairs, enforce quality inspection, and update resolution milestones for the Bhopal Municipal Corporation.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setActiveTab('complaints');
                      fetchComplaints();
                    }}
                    iconLeft={<Icon name="layers" size={16} />}
                  >
                    View Queue ({stats.total_assigned})
                  </Button>
                </div>
              </div>

              {overviewError && (
                <Alert variant="danger" title="Connection Error" style={{ marginBottom: '1.5rem' }}>
                  {overviewError}
                </Alert>
              )}

              {/* Metric Cards Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '1rem',
                  marginBottom: '2rem',
                }}
              >
                {/* 1. Total Assigned */}
                <div className="cp-stat-card">
                  <div
                    className="cp-stat-icon-wrap"
                    style={{ backgroundColor: 'var(--color-navy-100)', color: 'var(--color-navy-700)' }}
                  >
                    <Icon name="layers" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.total_assigned}</div>
                    <div className="cp-stat-lbl">Total Assigned</div>
                  </div>
                </div>

                {/* 2. Pending */}
                <div className="cp-stat-card">
                  <div
                    className="cp-stat-icon-wrap"
                    style={{ backgroundColor: 'var(--color-warning-50, #fffbeb)', color: 'var(--color-warning-600, #d97706)' }}
                  >
                    <Icon name="clock" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.pending}</div>
                    <div className="cp-stat-lbl">Pending Triage</div>
                  </div>
                </div>

                {/* 3. Under Review */}
                <div className="cp-stat-card">
                  <div
                    className="cp-stat-icon-wrap"
                    style={{ backgroundColor: 'var(--color-info-50, #eff6ff)', color: 'var(--color-info-600, #2563eb)' }}
                  >
                    <Icon name="search" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.under_review}</div>
                    <div className="cp-stat-lbl">Under Review</div>
                  </div>
                </div>

                {/* 4. In Progress */}
                <div className="cp-stat-card">
                  <div
                    className="cp-stat-icon-wrap"
                    style={{ backgroundColor: 'var(--color-teal-100)', color: 'var(--color-teal-700)' }}
                  >
                    <Icon name="road" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.in_progress}</div>
                    <div className="cp-stat-lbl">In Progress</div>
                  </div>
                </div>

                {/* 5. Resolved */}
                <div className="cp-stat-card">
                  <div
                    className="cp-stat-icon-wrap"
                    style={{ backgroundColor: 'var(--color-success-50, #f0fdf4)', color: 'var(--color-success-600, #16a34a)' }}
                  >
                    <Icon name="check-circle" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.resolved}</div>
                    <div className="cp-stat-lbl">Resolved Issues</div>
                  </div>
                </div>
              </div>

              {/* Recent Assigned Complaints Strip */}
              <div style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
                    Recent Assigned Complaints
                  </h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setActiveTab('complaints');
                      fetchComplaints();
                    }}
                  >
                    View All Queue &rarr;
                  </Button>
                </div>

                {recentComplaints.length === 0 ? (
                  <Card variant="bordered" style={{ padding: '2.5rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📭</div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.25rem' }}>
                      No Complaints Currently Assigned
                    </h3>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: '0.88rem' }}>
                      When municipal administrators allocate field grievances in your ward, they will appear here.
                    </p>
                  </Card>
                ) : (
                  <Card variant="bordered" style={{ padding: 0 }}>
                    <div className="cp-table-responsive">
                      <table className="cp-dashboard-table">
                        <thead>
                          <tr>
                            <th>Complaint ID</th>
                            <th>Category & Title</th>
                            <th>Location / Ward</th>
                            <th>Date Assigned</th>
                            <th>Current Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentComplaints.map((item) => (
                            <tr key={item.id}>
                              <td style={{ fontWeight: 700, color: 'var(--color-navy-700)' }}>
                                {item.complaint_id}
                              </td>
                              <td>
                                <div style={{ fontWeight: 600, color: 'var(--color-slate-900)' }}>{item.title}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>{item.category}</div>
                              </td>
                              <td>
                                <div>{item.location}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)' }}>
                                  Ward {item.ward_number || 'N/A'}
                                </div>
                              </td>
                              <td>{formatDate(item.created_at)}</td>
                              <td>
                                <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                                  {item.status}
                                </Badge>
                              </td>
                              <td>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => handleOpenDetail(item.complaint_id)}
                                >
                                  Manage Status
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
              TAB 2: COMPLAINTS MANAGEMENT QUEUE
              ------------------------------------------------------------- */}
          {activeTab === 'complaints' && (
            <div>
              <div style={{ marginBottom: '1.5rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Assigned Grievance Management Queue
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Monitor, inspect, triage, and record resolution milestones for civic reports assigned to your unit.
                </p>
              </div>

              {/* Search & Filter Toolbar */}
              <Card variant="bordered" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
                <form onSubmit={handleSearchSubmit}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '1rem',
                      alignItems: 'flex-end',
                    }}
                  >
                    {/* Search Field */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Search Complaints
                      </label>
                      <Input
                        placeholder="Search ID, title, address..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        fullWidth
                      />
                    </div>

                    {/* Status Filter */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Lifecycle Status
                      </label>
                      <Select
                        options={STATUS_OPTIONS}
                        value={statusFilter}
                        onChange={(e) => {
                          setStatusFilter(e.target.value);
                          setCurrentPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Category Filter */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Problem Category
                      </label>
                      <Select
                        options={CATEGORY_OPTIONS}
                        value={categoryFilter}
                        onChange={(e) => {
                          setCategoryFilter(e.target.value);
                          setCurrentPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Priority Tier Filter */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Priority Level
                      </label>
                      <Select
                        options={PRIORITY_OPTIONS}
                        value={priorityFilter}
                        onChange={(e) => {
                          setPriorityFilter(e.target.value);
                          setCurrentPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Sort Order */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Sort Chronology
                      </label>
                      <Select
                        options={SORT_OPTIONS}
                        value={sortOrder}
                        onChange={(e) => {
                          setSortOrder(e.target.value);
                          setCurrentPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button type="submit" variant="primary" size="md" style={{ flex: 1 }}>
                        Apply Filters
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => {
                          setSearchTerm('');
                          setStatusFilter('ALL');
                          setCategoryFilter('ALL');
                          setPriorityFilter('ALL');
                          setSortOrder('newest');
                          setCurrentPage(1);
                        }}
                      >
                        Reset
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>

              {/* Status Filter Quick Pills */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                {['ALL', 'PENDING', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map((pill) => (
                  <Button
                    key={pill}
                    size="sm"
                    variant={statusFilter === pill ? 'primary' : 'outline'}
                    onClick={() => {
                      setStatusFilter(pill);
                      setCurrentPage(1);
                    }}
                  >
                    {pill.replace('_', ' ')}
                  </Button>
                ))}
              </div>

              {/* Table or Empty State */}
              {complaintsLoading ? (
                <Card variant="bordered" style={{ padding: '3rem', textAlign: 'center' }}>
                  <Spinner size="lg" />
                  <div style={{ marginTop: '1rem', color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
                    Loading assigned grievance records...
                  </div>
                </Card>
              ) : complaintsData.items.length === 0 ? (
                <div className="cp-empty-state-box">
                  <div className="cp-empty-icon">📂</div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.4rem' }}>
                    No Matching Complaints in Queue
                  </h3>
                  <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
                    No assigned grievances matched your current filter criteria. Try resetting filters or searching a different keyword.
                  </p>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('ALL');
                      setCategoryFilter('ALL');
                      setCurrentPage(1);
                    }}
                  >
                    Clear All Filters
                  </Button>
                </div>
              ) : (
                <Card variant="bordered" style={{ padding: 0 }}>
                  <div className="cp-table-responsive">
                    <table className="cp-dashboard-table">
                      <thead>
                        <tr>
                          <th>Complaint ID</th>
                          <th>Issue Title & Citizen</th>
                          <th>Category</th>
                          <th>Location & Ward</th>
                          <th>Priority / Score</th>
                          <th>Date Filed</th>
                          <th>Current Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {complaintsData.items.map((item) => (
                          <tr key={item.id}>
                            <td style={{ fontWeight: 700, color: 'var(--color-navy-700)' }}>
                              {item.complaint_id}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--color-slate-900)' }}>{item.title}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                                Citizen: {item.citizen_name || 'Anonymous Citizen'}
                              </div>
                            </td>
                            <td>{item.category}</td>
                            <td>
                              <div>{item.location}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)' }}>
                                Ward {item.ward_number || 'N/A'}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Badge
                                  variant={
                                    item.priority === 'CRITICAL'
                                      ? 'danger'
                                      : item.priority === 'HIGH'
                                      ? 'warning'
                                      : item.priority === 'MEDIUM'
                                      ? 'primary'
                                      : 'neutral'
                                  }
                                  size="sm"
                                >
                                  {item.priority || 'LOW'}
                                </Badge>
                                {item.duplicate_status === 'SUSPECTED' && (
                                  <Badge variant="warning" size="sm" title="Suspected Duplicate">
                                    DUP?
                                  </Badge>
                                )}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                                Score: {item.urgency_score || 25}/100
                              </div>
                            </td>
                            <td>{formatDate(item.created_at)}</td>
                            <td>
                              <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                                {item.status}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleOpenDetail(item.complaint_id)}
                              >
                                Manage
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '1rem 1.5rem',
                      borderTop: '1px solid var(--color-slate-200)',
                      flexWrap: 'wrap',
                      gap: '1rem',
                    }}
                  >
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)' }}>
                      Showing Page <strong>{complaintsData.page || 1}</strong> of{' '}
                      <strong>{complaintsData.total_pages || complaintsData.totalPages || 1}</strong> ({complaintsData.total || 0} total assigned)
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={complaintsData.page <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        &larr; Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={complaintsData.page >= complaintsData.totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                      >
                        Next &rarr;
                      </Button>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* -------------------------------------------------------------
              TAB 3: OPERATIONS MAP
              ------------------------------------------------------------- */}
          {activeTab === 'map' && (
            <div>
              <div style={{ marginBottom: '1.25rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Field Operations Spatial Map
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Interactive PostGIS map displaying grievances assigned to your unit. Click any pin to inspect details or update resolution status.
                </p>
              </div>

              <CityMap
                token={token}
                assignedOnly={true}
                onSelectComplaint={handleOpenDetail}
                height="620px"
              />
            </div>
          )}

          {/* -------------------------------------------------------------
              TAB 4: OFFICER PROFILE & WARD ASSIGNMENT
              ------------------------------------------------------------- */}
          {activeTab === 'profile' && (
            <div>
              <div style={{ marginBottom: '1.75rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Officer Profile & Municipal Jurisdiction
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Your official BMC credentials, departmental role, and assigned municipal coverage area.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
                {/* Profile Card */}
                <Card variant="bordered">
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1.25rem' }}>
                    Officer Credentials
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', display: 'block' }}>
                        OFFICER FULL NAME
                      </span>
                      <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-slate-900)' }}>
                        {officer?.full_name}
                      </span>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', display: 'block' }}>
                        OFFICIAL EMAIL
                      </span>
                      <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>
                        {officer?.email}
                      </span>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', display: 'block' }}>
                        DEPARTMENT & UNIT
                      </span>
                      <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>
                        {officer?.department || 'Public Works (Roads & Drainage)'}
                      </span>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', display: 'block' }}>
                        PRIMARY CONTACT NUMBER
                      </span>
                      <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>
                        {officer?.phone_number || '+91 98260 12345'}
                      </span>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', display: 'block' }}>
                        ROLE & PERMISSIONS
                      </span>
                      <Badge variant="primary" size="md" style={{ marginTop: '0.25rem' }}>
                        {officer?.role} (Field Operations)
                      </Badge>
                    </div>
                  </div>
                </Card>

                {/* Ward Coverage Info */}
                <Card variant="bordered">
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1.25rem' }}>
                    Jurisdiction & Field Protocols
                  </h3>
                  <p style={{ color: 'var(--color-slate-600)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1rem' }}>
                    Assigned to <strong>Ward {officer?.ward_number || 45} (MP Nagar Zone)</strong> in Bhopal, Madhya Pradesh. Field engineers are mandated to inspect potholes, road cracks, and broken street infrastructure within 24 hours of triage.
                  </p>
                  <Alert variant="info" title="Standard Operating Procedures">
                    1. Update status to <strong>UNDER_REVIEW</strong> once initial site inspection begins.<br />
                    2. Advance to <strong>IN_PROGRESS</strong> when field contractor or repair squad is deployed.<br />
                    3. Record technical notes upon marking <strong>RESOLVED</strong> for municipal audit compliance.<br />
                    4. Rejections strictly require a documented administrative reason.
                  </Alert>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* -------------------------------------------------------------
          3. COMPLAINT DETAIL & STATUS UPDATE MODAL
          ------------------------------------------------------------- */}
      {selectedComplaint && (
        <Modal
          isOpen={!!selectedComplaint}
          onClose={() => {
            setSelectedComplaint(null);
            setUpdateSuccess('');
            setUpdateError('');
          }}
          title={`Grievance Management: ${selectedComplaint.complaint_id}`}
          footer={
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setSelectedComplaint(null);
                setUpdateSuccess('');
                setUpdateError('');
              }}
            >
              Close Window
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Success & Error Banners */}
            {updateSuccess && (
              <Alert variant="success" title="Status Updated">
                {updateSuccess}
              </Alert>
            )}
            {updateError && (
              <Alert variant="danger" title="Update Failed">
                {updateError}
              </Alert>
            )}

            {/* Complaint Header Summary */}
            <div
              style={{
                backgroundColor: 'var(--color-slate-50)',
                padding: '1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-slate-200)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                <div>
                  <Badge variant="primary" size="sm" style={{ marginBottom: '0.35rem' }}>
                    {selectedComplaint.category}
                  </Badge>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
                    {selectedComplaint.title}
                  </h2>
                </div>
                <Badge variant={getStatusBadgeVariant(selectedComplaint.status)} size="md">
                  Current: {selectedComplaint.status}
                </Badge>
              </div>

              <p style={{ color: 'var(--color-slate-700)', fontSize: '0.92rem', lineHeight: 1.6, margin: '0.75rem 0' }}>
                {selectedComplaint.description}
              </p>

              {/* Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '0.75rem',
                  fontSize: '0.85rem',
                  marginTop: '1rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--color-slate-200)',
                }}
              >
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Location:</span>
                  <span style={{ fontWeight: 600 }}>{selectedComplaint.location}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Ward Number:</span>
                  <span style={{ fontWeight: 600 }}>Ward {selectedComplaint.ward_number || 'N/A'} (Bhopal)</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Reported By:</span>
                  <span style={{ fontWeight: 600 }}>{selectedComplaint.citizen_name || 'Citizen'}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Date Filed:</span>
                  <span style={{ fontWeight: 600 }}>{formatDate(selectedComplaint.created_at)}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Urgency Priority:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem' }}>
                    <Badge
                      variant={
                        selectedComplaint.priority === 'CRITICAL'
                          ? 'danger'
                          : selectedComplaint.priority === 'HIGH'
                          ? 'warning'
                          : selectedComplaint.priority === 'MEDIUM'
                          ? 'primary'
                          : 'neutral'
                      }
                      size="sm"
                    >
                      {selectedComplaint.priority || 'LOW'}
                    </Badge>
                    <span style={{ fontWeight: 600, color: 'var(--color-navy-700)', fontSize: '0.8rem' }}>
                      ({selectedComplaint.urgency_score || 25}/100)
                    </span>
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Duplicate Status:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.15rem' }}>
                    <Badge
                      variant={
                        selectedComplaint.duplicate_status === 'CONFIRMED'
                          ? 'danger'
                          : selectedComplaint.duplicate_status === 'SUSPECTED'
                          ? 'warning'
                          : selectedComplaint.duplicate_status === 'DISMISSED'
                          ? 'success'
                          : 'neutral'
                      }
                      size="sm"
                    >
                      {selectedComplaint.duplicate_status || 'NONE'}
                    </Badge>
                    {selectedComplaint.duplicate_of_ref && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                        of {selectedComplaint.duplicate_of_ref}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>GPS Coordinates:</span>
                  <a
                    href={`https://www.google.com/maps?q=${selectedComplaint.latitude},${selectedComplaint.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--color-teal-600)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    📍 {selectedComplaint.latitude.toFixed(5)}, {selectedComplaint.longitude.toFixed(5)} &nearr;
                  </a>
                </div>
              </div>

              {/* Photo Evidence Section */}
              {selectedComplaint.image_url ? (
                <div style={{ marginTop: '1rem' }}>
                  <span style={{ color: 'var(--color-slate-600)', fontWeight: 600, fontSize: '0.85rem', display: 'block', marginBottom: '0.4rem' }}>
                    Photo Proof Attachment:
                  </span>
                  <div
                    style={{
                      maxHeight: '220px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1px solid var(--color-slate-200)',
                      display: 'inline-block',
                    }}
                  >
                    <img
                      src={formatImageUrl(selectedComplaint.image_url)}
                      alt="Grievance evidence"
                      style={{ maxHeight: '220px', objectFit: 'cover', display: 'block' }}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        if (e.currentTarget.parentElement) {
                          e.currentTarget.parentElement.innerHTML = '<span style="padding:12px;color:var(--color-slate-400);font-size:0.8rem;display:inline-block;">📷 Photo attachment preview unavailable</span>';
                        }
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: 'var(--color-slate-400)', fontStyle: 'italic' }}>
                  No photo evidence attachment provided by citizen reporter.
                </div>
              )}

              {/* Prior Resolution Notes if resolved */}
              {selectedComplaint.resolution_notes && (
                <div
                  style={{
                    marginTop: '1rem',
                    padding: '0.75rem 1rem',
                    backgroundColor: 'var(--color-success-50, #f0fdf4)',
                    border: '1px solid var(--color-success-200, #bbf7d0)',
                    borderRadius: '6px',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-success-700)', display: 'block' }}>
                    RECORDED TECHNICAL RESOLUTION NOTES:
                  </span>
                  <span style={{ fontSize: '0.88rem', color: 'var(--color-success-800)' }}>
                    {selectedComplaint.resolution_notes}
                  </span>
                </div>
              )}
            </div>

            {/* Lifecycle Status Transition Action Form */}
            <Card variant="bordered" style={{ padding: '1.25rem', borderColor: 'var(--color-teal-300)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--color-teal-100)',
                    color: 'var(--color-teal-800)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="check" size={16} />
                </span>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
                  Execute Status Transition
                </h3>
              </div>

              <form onSubmit={handleStatusUpdateSubmit}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Status Selection */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-slate-800)', marginBottom: '0.4rem' }}>
                      Target Status <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Select
                      options={[
                        { value: 'PENDING', label: 'PENDING (Awaiting Review)' },
                        { value: 'UNDER_REVIEW', label: 'UNDER_REVIEW (Site Inspection Assigned)' },
                        { value: 'IN_PROGRESS', label: 'IN_PROGRESS (Field Remediation Deployed)' },
                        { value: 'RESOLVED', label: 'RESOLVED (Repaired & Completed)' },
                        { value: 'REJECTED', label: 'REJECTED (Invalid / Out of Jurisdiction)' },
                      ]}
                      value={updateStatus}
                      onChange={(e) => setUpdateStatus(e.target.value)}
                      fullWidth
                    />
                  </div>

                  {/* Warning on Rejection */}
                  {updateStatus === 'REJECTED' && (
                    <Alert variant="warning" title="Mandatory Rejection Justification Required">
                      To reject a grievance, you must document a formal justification (e.g. private property dispute, duplicate filing, or not under BMC purview).
                    </Alert>
                  )}

                  {/* Officer Remarks */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-slate-800)', marginBottom: '0.4rem' }}>
                      Officer Inspection Remarks {updateStatus === 'REJECTED' && <span style={{ color: 'red' }}>*</span>}
                    </label>
                    <textarea
                      rows={3}
                      value={updateRemarks}
                      onChange={(e) => setUpdateRemarks(e.target.value)}
                      placeholder={
                        updateStatus === 'REJECTED'
                          ? 'Enter mandatory reason for rejecting this civic report...'
                          : 'Enter field observations, team dispatched details, or inspection notes...'
                      }
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-slate-300)',
                        fontSize: '0.88rem',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>

                  {/* Resolution Notes (Shown when status is RESOLVED) */}
                  {updateStatus === 'RESOLVED' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-success-700)', marginBottom: '0.4rem' }}>
                        Technical Resolution Notes & Audit Remarks
                      </label>
                      <textarea
                        rows={2}
                        value={updateResolutionNotes}
                        onChange={(e) => setUpdateResolutionNotes(e.target.value)}
                        placeholder="e.g. Repaired 15 sqm bituminous patchwork with 50mm BC layer; street lamp fixture replaced with 45W LED unit."
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--color-success-400)',
                          fontSize: '0.88rem',
                          fontFamily: 'inherit',
                          backgroundColor: 'var(--color-success-50, #f0fdf4)',
                        }}
                      />
                    </div>
                  )}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isUpdating}
                    disabled={isUpdating}
                    style={{ marginTop: '0.5rem' }}
                  >
                    Confirm & Publish Status Transition
                  </Button>
                </div>
              </form>
            </Card>

            {/* Audit History Timeline Preview */}
            {timelineData && timelineData.history && timelineData.history.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '0.75rem' }}>
                  Chronological Status History Audit Trail
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {timelineData.history.map((h) => (
                    <div
                      key={h.id}
                      style={{
                        display: 'flex',
                        gap: '0.85rem',
                        padding: '0.75rem',
                        backgroundColor: 'white',
                        borderRadius: '6px',
                        border: '1px solid var(--color-slate-200)',
                        fontSize: '0.85rem',
                      }}
                    >
                      <Badge variant={getStatusBadgeVariant(h.to_status)} size="sm">
                        {h.to_status}
                      </Badge>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 600, color: 'var(--color-slate-800)' }}>
                            {h.changed_by_name || 'System'}
                          </span>
                          <span style={{ color: 'var(--color-slate-400)', fontSize: '0.78rem' }}>
                            {formatDate(h.created_at)}
                          </span>
                        </div>
                        {h.remarks && (
                          <div style={{ color: 'var(--color-slate-600)', marginTop: '0.2rem', fontSize: '0.82rem' }}>
                            {h.remarks}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

export default OfficerDashboard;
