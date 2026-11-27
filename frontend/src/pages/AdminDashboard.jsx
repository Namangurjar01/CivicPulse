/**
 * CivicPulse - Administrator Dashboard and Citywide Monitoring System.
 *
 * Comprehensive governance console for Bhopal Municipal Corporation administrators:
 * 1. Citywide overview metrics (Complaints by status, citizens, officers) from PostgreSQL.
 * 2. Complaints monitoring across all Bhopal wards with search, filters, pagination, and assignment.
 * 3. User governance: list, search, provision new field engineers, activate/deactivate accounts.
 * 4. Performance intelligence: resolution rate, category & ward distributions, officer workloads.
 * 5. Strict role validation and Part 5 design system integration.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { adminService } from '../services/adminService';
import { complaintService } from '../services/complaintService';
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

const PRIORITY_OPTIONS = [
  { value: 'ALL', label: 'All Priorities' },
  { value: 'CRITICAL', label: '🚨 Critical (80-100)' },
  { value: 'HIGH', label: '⚠️ High (60-79)' },
  { value: 'MEDIUM', label: 'Medium (30-59)' },
  { value: 'LOW', label: 'Low (0-29)' },
];

const DUPLICATE_OPTIONS = [
  { value: 'ALL', label: 'All Duplicate Statuses' },
  { value: 'SUSPECTED', label: '⚠️ Suspected Duplicates' },
  { value: 'CONFIRMED', label: '🔗 Confirmed Duplicates' },
  { value: 'DISMISSED', label: '✓ Unique (Dismissed)' },
  { value: 'NONE', label: 'Standard (None)' },
];

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'Pothole', label: 'Pothole' },
  { value: 'Garbage', label: 'Garbage Overflow' },
  { value: 'Broken Streetlight', label: 'Broken Streetlight' },
  { value: 'Water Leakage', label: 'Water Leakage' },
  { value: 'Drainage', label: 'Drainage & Sewage' },
  { value: 'Other', label: 'Other Municipal Issues' },
];

const ROLE_OPTIONS = [
  { value: 'ALL', label: 'All Roles' },
  { value: 'OFFICER', label: 'Field Officers' },
  { value: 'CITIZEN', label: 'Citizens' },
  { value: 'ADMIN', label: 'Administrators' },
];

const USER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'active', label: 'Active Accounts' },
  { value: 'inactive', label: 'Deactivated Accounts' },
];

export function AdminDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  // Active navigation tab
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'complaints' | 'users' | 'performance'

  // Overview data
  const [dashboardData, setDashboardData] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(null);

  // Complaints monitoring state
  const [complaintsData, setComplaintsData] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [complaintsLoading, setComplaintsLoading] = useState(false);
  const [complaintsError, setComplaintsError] = useState(null);
  const [searchComplaint, setSearchComplaint] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [wardFilter, setWardFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [duplicateFilter, setDuplicateFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('newest');
  const [complaintsPage, setComplaintsPage] = useState(1);

  // Complaint Detail & Assignment Modal
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalDuplicates, setModalDuplicates] = useState([]);
  const [modalDuplicateLoading, setModalDuplicateLoading] = useState(false);
  const [dupActionMsg, setDupActionMsg] = useState('');
  const [dupActionError, setDupActionError] = useState('');
  const [officersList, setOfficersList] = useState([]);
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState('');
  const [assignError, setAssignError] = useState('');

  // User Management state
  const [usersData, setUsersData] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState(null);
  const [searchUser, setSearchUser] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [usersPage, setUsersPage] = useState(1);

  // Create Officer Modal state
  const [createOfficerModalOpen, setCreateOfficerModalOpen] = useState(false);
  const [newOfficerForm, setNewOfficerForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phoneNumber: '',
    department: 'Public Works (Roads & Drainage)',
    wardNumber: '45',
  });
  const [createOfficerSaving, setCreateOfficerSaving] = useState(false);
  const [createOfficerSuccess, setCreateOfficerSuccess] = useState('');
  const [createOfficerError, setCreateOfficerError] = useState('');

  // Edit Officer Modal state
  const [editOfficerModalOpen, setEditOfficerModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editOfficerForm, setEditOfficerForm] = useState({
    fullName: '',
    phoneNumber: '',
    department: '',
    wardNumber: '45',
  });
  const [editOfficerSaving, setEditOfficerSaving] = useState(false);
  const [editOfficerSuccess, setEditOfficerSuccess] = useState('');
  const [editOfficerError, setEditOfficerError] = useState('');

  // Performance metrics state
  const [performanceData, setPerformanceData] = useState(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState(null);

  // 1. Fetch Overview Data
  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await adminService.getOverview(token);
      setDashboardData(data);
      if (data.performance) {
        setPerformanceData(data.performance);
      }
    } catch (err) {
      console.error('Failed to load admin overview:', err);
      setOverviewError(err.message || 'Failed to connect to backend service.');
    } finally {
      setOverviewLoading(false);
    }
  }, [token]);

  // 2. Fetch Citywide Complaints
  const fetchComplaints = useCallback(async () => {
    if (!token) return;
    setComplaintsLoading(true);
    setComplaintsError(null);
    try {
      const data = await adminService.getComplaints(
        {
          search: searchComplaint,
          category: categoryFilter,
          status: statusFilter,
          ward: wardFilter,
          priority: priorityFilter,
          duplicateStatus: duplicateFilter,
          sort: sortOrder,
          page: complaintsPage,
          pageSize: 10,
        },
        token
      );
      setComplaintsData(data);
    } catch (err) {
      console.error('Failed to load citywide complaints:', err);
      setComplaintsError(err.message || 'Failed to load complaints.');
    } finally {
      setComplaintsLoading(false);
    }
  }, [token, searchComplaint, categoryFilter, statusFilter, wardFilter, priorityFilter, duplicateFilter, sortOrder, complaintsPage]);

  // 3. Fetch Users
  const fetchUsers = useCallback(async () => {
    if (!token) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const data = await adminService.getUsers(
        {
          search: searchUser,
          role: roleFilter,
          status: userStatusFilter,
          page: usersPage,
          pageSize: 10,
        },
        token
      );
      setUsersData(data);
    } catch (err) {
      console.error('Failed to load user directory:', err);
      setUsersError(err.message || 'Failed to load user directory.');
    } finally {
      setUsersLoading(false);
    }
  }, [token, searchUser, roleFilter, userStatusFilter, usersPage]);

  // 4. Fetch Officers for Assignment Dropdown
  const fetchOfficersList = useCallback(async () => {
    if (!token) return;
    try {
      const officers = await adminService.getOfficers(token);
      setOfficersList(officers);
      if (officers.length > 0 && !selectedOfficerId) {
        setSelectedOfficerId(String(officers[0].id));
      }
    } catch (err) {
      console.warn('Failed to load officers for assignment:', err);
    }
  }, [token, selectedOfficerId]);

  // Initial load
  useEffect(() => {
    fetchOverview();
    fetchOfficersList();
  }, [fetchOverview, fetchOfficersList]);

  // Trigger tab data fetches
  useEffect(() => {
    if (activeTab === 'complaints') {
      fetchComplaints();
    } else if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab, fetchComplaints, fetchUsers]);

  // Handle Complaint Search
  const handleComplaintSearchSubmit = (e) => {
    e.preventDefault();
    setComplaintsPage(1);
    fetchComplaints();
  };

  // Handle User Search
  const handleUserSearchSubmit = (e) => {
    e.preventDefault();
    setUsersPage(1);
    fetchUsers();
  };

  // Open Complaint Detail Modal
  const handleOpenComplaintDetail = async (complaintRef) => {
    setDetailLoading(true);
    setAssignSuccess('');
    setAssignError('');
    setDupActionMsg('');
    setDupActionError('');
    setModalDuplicates([]);
    try {
      const complaint = await adminService.getComplaintDetail(complaintRef, token);
      setSelectedComplaint(complaint);
      setAssignmentNotes('');
      if (complaint.assigned_officer_id) {
        setSelectedOfficerId(String(complaint.assigned_officer_id));
      }

      // Fetch potential duplicate candidates in vicinity
      try {
        setModalDuplicateLoading(true);
        const dups = await complaintService.getComplaintDuplicates(complaintRef, token);
        setModalDuplicates(dups || []);
      } catch (err) {
        console.warn('Could not fetch complaint duplicates:', err);
      } finally {
        setModalDuplicateLoading(false);
      }
    } catch (err) {
      alert(err.message || 'Failed to load complaint details.');
    } finally {
      setDetailLoading(false);
    }
  };

  // Handle Confirm Duplicate
  const handleConfirmDuplicate = async (targetRef) => {
    if (!selectedComplaint) return;
    setDupActionMsg('');
    setDupActionError('');
    try {
      const updated = await complaintService.confirmDuplicate(
        selectedComplaint.complaint_id,
        targetRef,
        'Confirmed as duplicate by administrator',
        token
      );
      setSelectedComplaint(updated);
      setDupActionMsg(`Successfully confirmed as duplicate of ${targetRef}.`);
      fetchComplaints();
    } catch (err) {
      setDupActionError(err.message || 'Failed to confirm duplicate.');
    }
  };

  // Handle Dismiss Duplicate
  const handleDismissDuplicate = async () => {
    if (!selectedComplaint) return;
    setDupActionMsg('');
    setDupActionError('');
    try {
      const updated = await complaintService.dismissDuplicate(
        selectedComplaint.complaint_id,
        'Dismissed as unique grievance by administrator',
        token
      );
      setSelectedComplaint(updated);
      setDupActionMsg('Suspected duplicate dismissed. Grievance verified as unique issue.');
      fetchComplaints();
    } catch (err) {
      setDupActionError(err.message || 'Failed to dismiss duplicate.');
    }
  };

  // Handle Complaint Assignment Submit
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setAssignSuccess('');
    setAssignError('');

    if (!selectedOfficerId) {
      setAssignError('Please select a valid municipal field officer.');
      return;
    }

    setIsAssigning(true);
    try {
      const updated = await adminService.assignComplaint(
        selectedComplaint.complaint_id,
        {
          officer_id: parseInt(selectedOfficerId, 10),
          notes: assignmentNotes.trim() || undefined,
        },
        token
      );

      setAssignSuccess(`Complaint ${updated.complaint_id} assigned to ${updated.assigned_officer_name || 'Officer'} successfully.`);
      setSelectedComplaint(updated);

      // Refresh overview and complaints table
      fetchOverview();
      if (activeTab === 'complaints') {
        fetchComplaints();
      }
    } catch (err) {
      console.error('Assignment failed:', err);
      setAssignError(err.message || 'Failed to assign complaint.');
    } finally {
      setIsAssigning(false);
    }
  };

  // Handle Create Officer Submit
  const handleCreateOfficerSubmit = async (e) => {
    e.preventDefault();
    setCreateOfficerSuccess('');
    setCreateOfficerError('');

    if (!newOfficerForm.fullName.trim() || !newOfficerForm.email.trim() || !newOfficerForm.password) {
      setCreateOfficerError('Full name, email, and password are required.');
      return;
    }
    if (newOfficerForm.password.length < 8) {
      setCreateOfficerError('Password must be at least 8 characters long.');
      return;
    }

    setCreateOfficerSaving(true);
    try {
      const created = await adminService.createOfficer(
        {
          full_name: newOfficerForm.fullName.trim(),
          email: newOfficerForm.email.trim(),
          password: newOfficerForm.password,
          phone_number: newOfficerForm.phoneNumber.trim() || undefined,
          department: newOfficerForm.department.trim() || undefined,
          ward_number: parseInt(newOfficerForm.wardNumber, 10) || undefined,
        },
        token
      );

      setCreateOfficerSuccess(`Officer ${created.full_name} (${created.email}) created successfully.`);
      setNewOfficerForm({
        fullName: '',
        email: '',
        password: '',
        phoneNumber: '',
        department: 'Public Works (Roads & Drainage)',
        wardNumber: '45',
      });

      // Refresh overview, users list, and officers dropdown
      fetchOverview();
      fetchOfficersList();
      fetchUsers();
    } catch (err) {
      console.error('Create officer failed:', err);
      setCreateOfficerError(err.message || 'Failed to create officer account.');
    } finally {
      setCreateOfficerSaving(false);
    }
  };

  // Open Edit Officer Modal
  const handleOpenEditOfficer = (userItem) => {
    setEditingUser(userItem);
    setEditOfficerForm({
      fullName: userItem.full_name || '',
      phoneNumber: userItem.phone_number || '',
      department: userItem.department || '',
      wardNumber: String(userItem.ward_number || '45'),
    });
    setEditOfficerSuccess('');
    setEditOfficerError('');
    setEditOfficerModalOpen(true);
  };

  // Handle Edit Officer Submit
  const handleEditOfficerSubmit = async (e) => {
    e.preventDefault();
    setEditOfficerSuccess('');
    setEditOfficerError('');

    setEditOfficerSaving(true);
    try {
      const updated = await adminService.updateOfficer(
        editingUser.id,
        {
          full_name: editOfficerForm.fullName.trim() || undefined,
          phone_number: editOfficerForm.phoneNumber.trim() || undefined,
          department: editOfficerForm.department.trim() || undefined,
          ward_number: parseInt(editOfficerForm.wardNumber, 10) || undefined,
        },
        token
      );

      setEditOfficerSuccess(`Profile for ${updated.full_name} updated successfully.`);
      fetchUsers();
      fetchOverview();
    } catch (err) {
      console.error('Update officer failed:', err);
      setEditOfficerError(err.message || 'Failed to update officer.');
    } finally {
      setEditOfficerSaving(false);
    }
  };

  // Handle User Status Toggle (Activate/Deactivate)
  const handleToggleUserStatus = async (userItem) => {
    const actionLabel = userItem.is_active ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${actionLabel} account for ${userItem.full_name} (${userItem.email})?`)) {
      return;
    }

    try {
      await adminService.toggleUserStatus(userItem.id, !userItem.is_active, token);
      fetchUsers();
      fetchOverview();
    } catch (err) {
      alert(err.message || `Failed to ${actionLabel} account.`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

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
    under_review_complaints: 0,
    in_progress_complaints: 0,
    resolved_complaints: 0,
    rejected_complaints: 0,
    total_citizens: 0,
    total_officers: 0,
    active_officers: 0,
  };
  const recentComplaints = dashboardData?.recent_complaints || [];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-bg-subtle)' }}>
      {/* -------------------------------------------------------------
          1. TOP ADMIN GOVERNANCE HEADER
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
          borderBottom: '2px solid var(--color-teal-500)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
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
                backgroundColor: 'var(--color-teal-600)',
                color: 'white',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
              }}
            >
              <Icon name="shield" size={20} />
            </span>
            <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
              Civic<span style={{ color: 'var(--color-teal-400)' }}>Pulse</span>
            </span>
          </Link>

          <span style={{ color: 'var(--color-slate-600)' }}>|</span>

          <Badge variant="primary" size="sm" style={{ fontWeight: 700 }}>
            Municipal Administration & Citywide Governance · BMC HQ
          </Badge>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <NotificationCenter />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#ffffff' }}>
              {user?.full_name || 'Municipal Administrator'}
            </span>
            <span style={{ fontSize: '0.72rem', color: 'var(--color-teal-300)' }}>
              SUPERUSER (Role: {user?.role})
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
          {/* Admin Identity Card */}
          <div className="cp-sidebar-user">
            <div
              className="cp-sidebar-avatar"
              style={{ backgroundColor: 'var(--color-teal-700)', color: 'white' }}
            >
              {(user?.full_name || 'A')[0].toUpperCase()}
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
                {user?.full_name}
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
                {user?.email}
              </div>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="cp-sidebar-nav" aria-label="Administrator Console Navigation">
            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <Icon name="chart" size={18} />
              <span>Citywide Overview</span>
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
              <span>All Complaints</span>
              {stats.total_complaints > 0 && (
                <Badge
                  variant="primary"
                  size="sm"
                  style={{ marginLeft: 'auto', fontSize: '0.72rem' }}
                >
                  {stats.total_complaints}
                </Badge>
              )}
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('users');
                fetchUsers();
              }}
            >
              <Icon name="user" size={18} />
              <span>User Governance</span>
              {stats.total_citizens + stats.total_officers > 0 && (
                <Badge
                  variant="neutral"
                  size="sm"
                  style={{ marginLeft: 'auto', fontSize: '0.72rem' }}
                >
                  {stats.total_citizens + stats.total_officers}
                </Badge>
              )}
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'performance' ? 'active' : ''}`}
              onClick={() => setActiveTab('performance')}
            >
              <Icon name="pulse" size={18} />
              <span>Performance Intelligence</span>
            </button>

            <button
              type="button"
              className="cp-sidebar-btn"
              onClick={() => navigate('/admin/analytics')}
              style={{
                background: 'linear-gradient(90deg, rgba(20, 184, 166, 0.08) 0%, transparent 100%)',
                borderLeft: '3px solid var(--color-teal-500)',
              }}
            >
              <Icon name="chart" size={18} />
              <span>Analytics & Intelligence</span>
              <Badge variant="teal" size="sm" style={{ marginLeft: 'auto', fontSize: '0.68rem', padding: '0.15rem 0.4rem' }}>
                Plotly
              </Badge>
            </button>

            <button
              type="button"
              className={`cp-sidebar-btn ${activeTab === 'map' ? 'active' : ''}`}
              onClick={() => setActiveTab('map')}
            >
              <Icon name="map-pin" size={18} />
              <span>Citywide Spatial Map</span>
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
              TAB 1: CITYWIDE OVERVIEW & KPIS
              ------------------------------------------------------------- */}
          {activeTab === 'overview' && (
            <div>
              {/* Welcome Section */}
              <div
                style={{
                  background: 'linear-gradient(135deg, var(--color-navy-950) 0%, var(--color-navy-900) 100%)',
                  borderRadius: 'var(--radius-lg)',
                  color: 'white',
                  padding: '1.75rem 2rem',
                  marginBottom: '2rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1.5rem',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.2)',
                  borderLeft: '4px solid var(--color-teal-500)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <span
                      style={{
                        backgroundColor: 'rgba(20, 184, 166, 0.25)',
                        color: 'var(--color-teal-300)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '4px',
                      }}
                    >
                      BMC MUNICIPAL HEADQUARTERS
                    </span>
                    <span style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
                      City of Bhopal · Madhya Pradesh
                    </span>
                  </div>
                  <h1 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                    Citywide Governance Console
                  </h1>
                  <p style={{ margin: '0.5rem 0 0 0', color: 'var(--color-slate-300)', fontSize: '0.92rem', maxWidth: '650px' }}>
                    Real-time operational command center monitoring citizen grievance triage, engineering resolution velocity, field workforce productivity, and municipal ward performance.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setActiveTab('complaints');
                      fetchComplaints();
                    }}
                    iconLeft={<Icon name="layers" size={16} />}
                  >
                    All Complaints ({stats.total_complaints})
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setCreateOfficerModalOpen(true);
                    }}
                    style={{ borderColor: 'rgba(255,255,255,0.3)', color: 'white' }}
                    iconLeft={<Icon name="plus" size={16} />}
                  >
                    Add Officer
                  </Button>
                </div>
              </div>

              {overviewError && (
                <Alert variant="danger" title="Connection Error" style={{ marginBottom: '1.5rem' }}>
                  {overviewError}
                </Alert>
              )}

              {/* 8 Real PostgreSQL KPI Metric Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '1rem',
                  marginBottom: '2rem',
                }}
              >
                {/* 1. Total Complaints */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-navy-100)', color: 'var(--color-navy-800)' }}>
                    <Icon name="layers" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.total_complaints}</div>
                    <div className="cp-stat-lbl">Total Complaints</div>
                  </div>
                </div>

                {/* 2. Pending */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-warning-50)', color: 'var(--color-warning-600)' }}>
                    <Icon name="clock" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.pending_complaints}</div>
                    <div className="cp-stat-lbl">Pending Triage</div>
                  </div>
                </div>

                {/* 3. Under Review */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-info-50)', color: 'var(--color-info-600)' }}>
                    <Icon name="search" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.under_review_complaints}</div>
                    <div className="cp-stat-lbl">Under Review</div>
                  </div>
                </div>

                {/* 4. In Progress */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-teal-100)', color: 'var(--color-teal-700)' }}>
                    <Icon name="road" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.in_progress_complaints}</div>
                    <div className="cp-stat-lbl">In Progress</div>
                  </div>
                </div>

                {/* 5. Resolved */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-success-50)', color: 'var(--color-success-600)' }}>
                    <Icon name="check-circle" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.resolved_complaints}</div>
                    <div className="cp-stat-lbl">Resolved Issues</div>
                  </div>
                </div>

                {/* 6. Rejected */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-danger-50)', color: 'var(--color-danger-600)' }}>
                    <Icon name="close" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.rejected_complaints}</div>
                    <div className="cp-stat-lbl">Rejected / Closed</div>
                  </div>
                </div>

                {/* 7. Registered Citizens */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-slate-100)', color: 'var(--color-slate-700)' }}>
                    <Icon name="user" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.total_citizens}</div>
                    <div className="cp-stat-lbl">Registered Citizens</div>
                  </div>
                </div>

                {/* 8. Active Field Officers */}
                <div className="cp-stat-card">
                  <div className="cp-stat-icon-wrap" style={{ backgroundColor: 'var(--color-teal-50)', color: 'var(--color-teal-800)' }}>
                    <Icon name="shield" size={24} />
                  </div>
                  <div>
                    <div className="cp-stat-val">{stats.active_officers}</div>
                    <div className="cp-stat-lbl">Active Field Officers</div>
                  </div>
                </div>
              </div>

              {/* Performance Summary Banner */}
              {performanceData && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '1rem',
                    marginBottom: '2rem',
                  }}
                >
                  <Card variant="bordered" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.25rem' }}>
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--color-teal-100)',
                        color: 'var(--color-teal-800)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        fontWeight: 800,
                      }}
                    >
                      %
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', fontWeight: 600 }}>
                        CITYWIDE RESOLUTION RATE
                      </div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-slate-900)' }}>
                        {performanceData.resolution_rate}%
                      </div>
                      <div
                        style={{
                          height: '6px',
                          backgroundColor: 'var(--color-slate-100)',
                          borderRadius: '3px',
                          marginTop: '0.4rem',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.min(100, performanceData.resolution_rate)}%`,
                            backgroundColor: 'var(--color-teal-500)',
                            borderRadius: '3px',
                          }}
                        />
                      </div>
                    </div>
                  </Card>

                  <Card variant="bordered" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.25rem' }}>
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--color-info-50)',
                        color: 'var(--color-info-700)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                      }}
                    >
                      ⏱️
                    </div>
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', fontWeight: 600 }}>
                        AVERAGE RESOLUTION TIME
                      </div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-slate-900)' }}>
                        {performanceData.avg_resolution_hours !== null
                          ? `${performanceData.avg_resolution_hours} Hours`
                          : 'Awaiting Resolution'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-400)', marginTop: '0.2rem' }}>
                        Time between citizen filing & final repair signoff
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              {/* Recent Citywide Complaints Strip */}
              <div style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
                    Recent Citywide Grievances
                  </h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setActiveTab('complaints');
                      fetchComplaints();
                    }}
                  >
                    View All Grievances &rarr;
                  </Button>
                </div>

                {recentComplaints.length === 0 ? (
                  <Card variant="bordered" style={{ padding: '2.5rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📭</div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.25rem' }}>
                      No Grievances Registered Yet
                    </h3>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: '0.88rem' }}>
                      Citizen reports filed across Bhopal will be streamed here in real-time.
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
                            <th>Citizen</th>
                            <th>Assigned Officer</th>
                            <th>Status</th>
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
                              <td>{item.citizen_name || 'Citizen'}</td>
                              <td>
                                {item.assigned_officer_name ? (
                                  <Badge variant="neutral" size="sm">
                                    {item.assigned_officer_name}
                                  </Badge>
                                ) : (
                                  <Badge variant="warning" size="sm">
                                    Unassigned
                                  </Badge>
                                )}
                              </td>
                              <td>
                                <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                                  {item.status}
                                </Badge>
                              </td>
                              <td>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => handleOpenComplaintDetail(item.complaint_id)}
                                >
                                  Inspect / Assign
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
              TAB 2: CITYWIDE COMPLAINT MONITORING
              ------------------------------------------------------------- */}
          {activeTab === 'complaints' && (
            <div>
              <div style={{ marginBottom: '1.5rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Citywide Grievance Monitoring & Allocation
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Monitor all citizen reports across Bhopal, inspect GPS coordinates, audit lifecycle logs, and assign engineering officers.
                </p>
              </div>

              {/* Search & Filter Toolbar */}
              <Card variant="bordered" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
                <form onSubmit={handleComplaintSearchSubmit}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: '1rem',
                      alignItems: 'flex-end',
                    }}
                  >
                    {/* Search Field */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Search Grievance
                      </label>
                      <Input
                        placeholder="Search ID, title, street..."
                        value={searchComplaint}
                        onChange={(e) => setSearchComplaint(e.target.value)}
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
                          setComplaintsPage(1);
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
                          setComplaintsPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Priority Tier Filter */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Urgency Priority
                      </label>
                      <Select
                        options={PRIORITY_OPTIONS}
                        value={priorityFilter}
                        onChange={(e) => {
                          setPriorityFilter(e.target.value);
                          setComplaintsPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Duplicate Status Filter */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Duplicate Status
                      </label>
                      <Select
                        options={DUPLICATE_OPTIONS}
                        value={duplicateFilter}
                        onChange={(e) => {
                          setDuplicateFilter(e.target.value);
                          setComplaintsPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Sort Order */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Sort Order
                      </label>
                      <Select
                        options={[
                          { value: 'newest', label: 'Newest First' },
                          { value: 'oldest', label: 'Oldest First' },
                        ]}
                        value={sortOrder}
                        onChange={(e) => {
                          setSortOrder(e.target.value);
                          setComplaintsPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button type="submit" variant="primary" size="md" style={{ flex: 1 }}>
                        Filter
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => {
                          setSearchComplaint('');
                          setStatusFilter('ALL');
                          setCategoryFilter('ALL');
                          setWardFilter('ALL');
                          setPriorityFilter('ALL');
                          setDuplicateFilter('ALL');
                          setSortOrder('newest');
                          setComplaintsPage(1);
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
                      setComplaintsPage(1);
                    }}
                  >
                    {pill.replace('_', ' ')}
                  </Button>
                ))}
              </div>

              {/* Complaints Table */}
              {complaintsLoading ? (
                <Card variant="bordered" style={{ padding: '3rem', textAlign: 'center' }}>
                  <Spinner size="lg" />
                  <div style={{ marginTop: '1rem', color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
                    Loading citywide grievance records...
                  </div>
                </Card>
              ) : complaintsData.items.length === 0 ? (
                <div className="cp-empty-state-box">
                  <div className="cp-empty-icon">📂</div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.4rem' }}>
                    No Matching Complaints Found
                  </h3>
                  <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
                    No municipal grievances matched your current filter criteria. Try resetting filters.
                  </p>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setSearchComplaint('');
                      setStatusFilter('ALL');
                      setCategoryFilter('ALL');
                      setComplaintsPage(1);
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
                          <th>Category & Title</th>
                          <th>Location / Ward</th>
                          <th>Citizen</th>
                          <th>Assigned Officer</th>
                          <th>Priority / Score</th>
                          <th>Duplicate Status</th>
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
                                {item.category}
                              </div>
                            </td>
                            <td>
                              <div>{item.location}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)' }}>
                                Ward {item.ward_number || 'N/A'}
                              </div>
                            </td>
                            <td>{item.citizen_name || 'Citizen'}</td>
                            <td>
                              {item.assigned_officer_name ? (
                                <div>
                                  <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{item.assigned_officer_name}</span>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-500)' }}>
                                    {item.assigned_officer_department || 'Field Engineer'}
                                  </div>
                                </div>
                              ) : (
                                <Badge variant="warning" size="sm">
                                  Unassigned
                                </Badge>
                              )}
                            </td>
                            <td>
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
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                                Score: {item.urgency_score || 25}/100
                              </div>
                            </td>
                            <td>
                              <Badge
                                variant={
                                  item.duplicate_status === 'CONFIRMED'
                                    ? 'danger'
                                    : item.duplicate_status === 'SUSPECTED'
                                    ? 'warning'
                                    : item.duplicate_status === 'DISMISSED'
                                    ? 'success'
                                    : 'neutral'
                                }
                                size="sm"
                              >
                                {item.duplicate_status || 'NONE'}
                              </Badge>
                              {item.duplicate_of_ref && (
                                <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                                  of {item.duplicate_of_ref}
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                                {item.status}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleOpenComplaintDetail(item.complaint_id)}
                              >
                                Manage / Assign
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
                      Showing Page <strong>{complaintsData.page}</strong> of{' '}
                      <strong>{complaintsData.totalPages}</strong> ({complaintsData.total} total complaints)
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={complaintsData.page <= 1}
                        onClick={() => setComplaintsPage((p) => Math.max(1, p - 1))}
                      >
                        &larr; Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={complaintsData.page >= complaintsData.totalPages}
                        onClick={() => setComplaintsPage((p) => p + 1)}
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
              TAB 3: USER MANAGEMENT & OFFICER PROVISIONING
              ------------------------------------------------------------- */}
          {activeTab === 'users' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
                    User Governance & Officer Provisioning
                  </h1>
                  <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem', margin: '0.25rem 0 0 0' }}>
                    Manage municipal field engineers, view registered citizens, assign departmental wards, and control platform access.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setCreateOfficerSuccess('');
                    setCreateOfficerError('');
                    setCreateOfficerModalOpen(true);
                  }}
                  iconLeft={<Icon name="plus" size={16} />}
                >
                  Provision New Field Officer
                </Button>
              </div>

              {/* User Search & Role Filter Toolbar */}
              <Card variant="bordered" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
                <form onSubmit={handleUserSearchSubmit}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '1rem',
                      alignItems: 'flex-end',
                    }}
                  >
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Search User
                      </label>
                      <Input
                        placeholder="Search name, email, department..."
                        value={searchUser}
                        onChange={(e) => setSearchUser(e.target.value)}
                        fullWidth
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        User Role
                      </label>
                      <Select
                        options={ROLE_OPTIONS}
                        value={roleFilter}
                        onChange={(e) => {
                          setRoleFilter(e.target.value);
                          setUsersPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Account Status
                      </label>
                      <Select
                        options={USER_STATUS_OPTIONS}
                        value={userStatusFilter}
                        onChange={(e) => {
                          setUserStatusFilter(e.target.value);
                          setUsersPage(1);
                        }}
                        fullWidth
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button type="submit" variant="primary" size="md" style={{ flex: 1 }}>
                        Filter Users
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => {
                          setSearchUser('');
                          setRoleFilter('ALL');
                          setUserStatusFilter('ALL');
                          setUsersPage(1);
                        }}
                      >
                        Reset
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>

              {/* Users Table */}
              {usersLoading ? (
                <Card variant="bordered" style={{ padding: '3rem', textAlign: 'center' }}>
                  <Spinner size="lg" />
                  <div style={{ marginTop: '1rem', color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
                    Loading platform users directory...
                  </div>
                </Card>
              ) : usersData.items.length === 0 ? (
                <div className="cp-empty-state-box">
                  <div className="cp-empty-icon">👥</div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.4rem' }}>
                    No Users Matching Filter
                  </h3>
                  <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
                    No platform accounts found matching your current filter. Try resetting.
                  </p>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => {
                      setSearchUser('');
                      setRoleFilter('ALL');
                      setUserStatusFilter('ALL');
                      setUsersPage(1);
                    }}
                  >
                    Reset Filter
                  </Button>
                </div>
              ) : (
                <Card variant="bordered" style={{ padding: 0 }}>
                  <div className="cp-table-responsive">
                    <table className="cp-dashboard-table">
                      <thead>
                        <tr>
                          <th>User Full Name & Email</th>
                          <th>Role</th>
                          <th>Department / Ward</th>
                          <th>Associated Issues</th>
                          <th>Account Status</th>
                          <th>Registration Date</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersData.items.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <div style={{ fontWeight: 700, color: 'var(--color-slate-900)' }}>{u.full_name}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>{u.email}</div>
                              {u.phone_number && (
                                <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-400)' }}>
                                  📞 {u.phone_number}
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge
                                variant={
                                  u.role === 'ADMIN'
                                    ? 'primary'
                                    : u.role === 'OFFICER'
                                    ? 'info'
                                    : 'neutral'
                                }
                                size="sm"
                              >
                                {u.role}
                              </Badge>
                            </td>
                            <td>
                              <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                {u.department || 'N/A'}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)' }}>
                                {u.ward_number ? `Ward ${u.ward_number} (Bhopal)` : 'Citywide'}
                              </div>
                            </td>
                            <td>
                              <Badge variant="neutral" size="sm">
                                {u.complaints_count}{' '}
                                {u.role === 'OFFICER' ? 'assigned' : 'filed'}
                              </Badge>
                            </td>
                            <td>
                              <Badge variant={u.is_active ? 'success' : 'danger'} size="sm">
                                {u.is_active ? 'Active' : 'Deactivated'}
                              </Badge>
                            </td>
                            <td>{formatDate(u.created_at)}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.35rem' }}>
                                {u.role === 'OFFICER' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenEditOfficer(u)}
                                  >
                                    Edit Ward
                                  </Button>
                                )}
                                {u.id !== user?.id && (
                                  <Button
                                    size="sm"
                                    variant={u.is_active ? 'ghost' : 'outline'}
                                    style={{
                                      color: u.is_active ? 'var(--color-danger-600)' : 'var(--color-success-600)',
                                    }}
                                    onClick={() => handleToggleUserStatus(u)}
                                  >
                                    {u.is_active ? 'Deactivate' : 'Activate'}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Users Pagination */}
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
                      Showing Page <strong>{usersData.page}</strong> of{' '}
                      <strong>{usersData.totalPages}</strong> ({usersData.total} total users)
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersData.page <= 1}
                        onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      >
                        &larr; Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersData.page >= usersData.totalPages}
                        onClick={() => setUsersPage((p) => p + 1)}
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
              TAB 4: PERFORMANCE INTELLIGENCE
              ------------------------------------------------------------- */}
          {activeTab === 'performance' && (
            <div>
              <div style={{ marginBottom: '1.75rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Municipal Performance & Operational Intelligence
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Citywide breakdown of civic issues by problem domain, municipal ward distribution, and field engineer workloads.
                </p>
              </div>

              {/* 1. Category Distribution Cards */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1rem' }}>
                  Grievance Volume by Problem Domain
                </h3>

                {performanceData?.category_distribution?.length === 0 ? (
                  <Card variant="bordered" style={{ padding: '2rem', textAlign: 'center' }}>
                    No grievance records available to aggregate category distributions.
                  </Card>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                      gap: '1rem',
                    }}
                  >
                    {performanceData?.category_distribution?.map((cat) => (
                      <Card key={cat.category} variant="bordered" style={{ padding: '1.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                            {cat.category}
                          </span>
                          <span style={{ fontWeight: 700, color: 'var(--color-teal-700)' }}>
                            {cat.count} issues ({cat.percentage}%)
                          </span>
                        </div>
                        <div
                          style={{
                            height: '8px',
                            backgroundColor: 'var(--color-slate-100)',
                            borderRadius: '4px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${cat.percentage}%`,
                              backgroundColor: 'var(--color-teal-600)',
                              borderRadius: '4px',
                            }}
                          />
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Officer Workload & Productivity Matrix */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1rem' }}>
                  Officer Workload & Resolution Productivity
                </h3>

                {performanceData?.officer_workloads?.length === 0 ? (
                  <Card variant="bordered" style={{ padding: '2rem', textAlign: 'center' }}>
                    No field officers currently provisioned.
                  </Card>
                ) : (
                  <Card variant="bordered" style={{ padding: 0 }}>
                    <div className="cp-table-responsive">
                      <table className="cp-dashboard-table">
                        <thead>
                          <tr>
                            <th>Field Officer</th>
                            <th>Department & Ward</th>
                            <th>Total Assigned</th>
                            <th>Under Review</th>
                            <th>In Progress</th>
                            <th>Resolved</th>
                            <th>Account Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {performanceData?.officer_workloads?.map((off) => (
                            <tr key={off.officer_id}>
                              <td>
                                <div style={{ fontWeight: 700, color: 'var(--color-slate-900)' }}>{off.officer_name}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>{off.email}</div>
                              </td>
                              <td>
                                <div style={{ fontWeight: 600 }}>{off.department || 'Public Works'}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)' }}>
                                  Ward {off.ward_number || 'N/A'} (Bhopal)
                                </div>
                              </td>
                              <td style={{ fontWeight: 700 }}>{off.total_assigned}</td>
                              <td>
                                <Badge variant="info" size="sm">
                                  {off.under_review}
                                </Badge>
                              </td>
                              <td>
                                <Badge variant="primary" size="sm">
                                  {off.in_progress}
                                </Badge>
                              </td>
                              <td>
                                <Badge variant="success" size="sm">
                                  {off.resolved}
                                </Badge>
                              </td>
                              <td>
                                <Badge variant={off.is_active ? 'success' : 'danger'} size="sm">
                                  {off.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </div>

              {/* 3. Ward Distribution Table */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1rem' }}>
                  Ward-Wise Grievance Distribution
                </h3>

                {performanceData?.ward_distribution?.length === 0 ? (
                  <Card variant="bordered" style={{ padding: '2rem', textAlign: 'center' }}>
                    No ward data currently recorded.
                  </Card>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                    {performanceData?.ward_distribution?.map((w) => (
                      <Card key={w.ward_number} variant="bordered" style={{ padding: '1rem', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', fontWeight: 600 }}>
                          BHOPAL WARD {w.ward_number}
                        </div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-navy-800)', marginTop: '0.25rem' }}>
                          {w.count}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-400)', marginTop: '0.1rem' }}>
                          Registered Grievances
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* -------------------------------------------------------------
              TAB 5: CITYWIDE SPATIAL MAP
              ------------------------------------------------------------- */}
          {activeTab === 'map' && (
            <div>
              <div style={{ marginBottom: '1.25rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.35rem' }}>
                  Citywide Spatial Intelligence Map
                </h1>
                <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem' }}>
                  Live PostGIS spatial visualization of civic grievances across all 85 Bhopal municipal wards with clustering, category filtering, and direct triage.
                </p>
              </div>

              <CityMap
                token={token}
                onSelectComplaint={handleOpenComplaintDetail}
                height="640px"
              />
            </div>
          )}
        </main>
      </div>

      {/* -------------------------------------------------------------
          MODAL 1: COMPLAINT DETAIL & OFFICER ASSIGNMENT
          ------------------------------------------------------------- */}
      {selectedComplaint && (
        <Modal
          isOpen={!!selectedComplaint}
          onClose={() => setSelectedComplaint(null)}
          title={`Complaint Monitoring: ${selectedComplaint.complaint_id}`}
          footer={
            <Button variant="outline" size="md" onClick={() => setSelectedComplaint(null)}>
              Close Window
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {assignSuccess && (
              <Alert variant="success" title="Assignment Successful">
                {assignSuccess}
              </Alert>
            )}
            {assignError && (
              <Alert variant="danger" title="Assignment Failed">
                {assignError}
              </Alert>
            )}

            {/* Details Box */}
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
                  {selectedComplaint.status}
                </Badge>
              </div>

              <p style={{ color: 'var(--color-slate-700)', fontSize: '0.92rem', lineHeight: 1.6, margin: '0.75rem 0' }}>
                {selectedComplaint.description}
              </p>

              {/* Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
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
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Citizen:</span>
                  <span style={{ fontWeight: 600 }}>{selectedComplaint.citizen_name || 'Citizen'}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>Date Filed:</span>
                  <span style={{ fontWeight: 600 }}>{formatDate(selectedComplaint.created_at)}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-slate-400)', display: 'block' }}>GPS Coordinates:</span>
                  <a
                    href={`https://www.google.com/maps?q=${selectedComplaint.latitude},${selectedComplaint.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--color-teal-600)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    📍 {selectedComplaint.latitude.toFixed(5)}, {selectedComplaint.longitude.toFixed(5)} ↗
                  </a>
                </div>
              </div>

              {/* Photo Proof */}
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
                  No photo evidence attachment provided.
                </div>
              )}
            </div>

            {/* Urgency Scoring & Duplicate Intelligence */}
            <Card variant="bordered" style={{ padding: '1.25rem', borderColor: 'var(--color-slate-300)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
                  🧠 Urgency Scoring & Duplicate Intelligence
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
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
                    Priority: {selectedComplaint.priority || 'LOW'}
                  </Badge>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-navy-700)' }}>
                    Score: {selectedComplaint.urgency_score || 25}/100
                  </span>
                </div>
              </div>

              {dupActionMsg && (
                <Alert variant="success" size="sm" style={{ marginBottom: '0.75rem' }}>
                  {dupActionMsg}
                </Alert>
              )}
              {dupActionError && (
                <Alert variant="danger" size="sm" style={{ marginBottom: '0.75rem' }}>
                  {dupActionError}
                </Alert>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--color-slate-500)', fontWeight: 600 }}>Duplicate Status:</span>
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
                  <span style={{ color: 'var(--color-slate-600)', fontSize: '0.8rem' }}>
                    Linked to master grievance: <strong>{selectedComplaint.duplicate_of_ref}</strong>
                  </span>
                )}
              </div>

              {/* Duplicate Candidates Review List */}
              {modalDuplicateLoading ? (
                <div style={{ padding: '0.75rem 0', fontSize: '0.85rem', color: 'var(--color-slate-500)' }}>
                  <Spinner size="sm" /> Scanning database for candidate duplicates in vicinity...
                </div>
              ) : modalDuplicates && modalDuplicates.length > 0 ? (
                <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '0.85rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#92400e', marginBottom: '0.5rem' }}>
                    Candidate Duplicates Within Vicinity ({modalDuplicates.length} found):
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {modalDuplicates.map((cand) => (
                      <div
                        key={cand.complaint_id}
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #fed7aa',
                          borderRadius: '6px',
                          padding: '0.6rem 0.85rem',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.82rem', color: 'var(--color-navy-700)' }}>
                              {cand.complaint_id}
                            </span>
                            <Badge variant="warning" size="sm">
                              {cand.similarity_score}% Match
                            </Badge>
                            <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                              ({cand.distance_meters}m away)
                            </span>
                          </div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-800)', marginTop: '0.15rem' }}>
                            {cand.title}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            style={{ backgroundColor: '#b45309', borderColor: '#b45309', fontSize: '0.75rem' }}
                            onClick={() => handleConfirmDuplicate(cand.complaint_id)}
                          >
                            Confirm Duplicate
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleDismissDuplicate}
                      style={{ fontSize: '0.75rem' }}
                    >
                      Dismiss (Mark Grievance as Unique)
                    </Button>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.82rem', color: 'var(--color-slate-500)', fontStyle: 'italic' }}>
                  No candidate duplicates detected within 1,000 meters in this category.
                </div>
              )}
            </Card>

            {/* Officer Assignment Form */}
            <Card variant="bordered" style={{ padding: '1.25rem', borderColor: 'var(--color-teal-400)' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '0.85rem' }}>
                Allocate / Reassign Field Officer
              </h3>

              <div style={{ marginBottom: '1rem', fontSize: '0.88rem' }}>
                Currently Assigned:{' '}
                {selectedComplaint.assigned_officer_name ? (
                  <Badge variant="success" size="sm">
                    {selectedComplaint.assigned_officer_name} ({selectedComplaint.assigned_officer_department || 'Field Ops'})
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm">
                    Unassigned
                  </Badge>
                )}
              </div>

              <form onSubmit={handleAssignSubmit}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Select Field Officer <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Select
                      options={officersList.map((o) => ({
                        value: String(o.id),
                        label: `${o.full_name} (${o.department || 'Field Engineer'} · Ward ${o.ward_number || 'All'})`,
                      }))}
                      value={selectedOfficerId}
                      onChange={(e) => setSelectedOfficerId(e.target.value)}
                      fullWidth
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Assignment Instructions / Triage Notes
                    </label>
                    <Input
                      placeholder="e.g. Priority dispatch for Ward 45 road squad..."
                      value={assignmentNotes}
                      onChange={(e) => setAssignmentNotes(e.target.value)}
                      fullWidth
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isAssigning}
                    disabled={isAssigning}
                  >
                    Confirm Officer Assignment
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </Modal>
      )}

      {/* -------------------------------------------------------------
          MODAL 2: CREATE FIELD OFFICER ACCOUNT
          ------------------------------------------------------------- */}
      <Modal
        isOpen={createOfficerModalOpen}
        onClose={() => setCreateOfficerModalOpen(false)}
        title="Provision Municipal Field Officer Account"
        footer={
          <Button variant="outline" size="md" onClick={() => setCreateOfficerModalOpen(false)}>
            Close
          </Button>
        }
      >
        <form onSubmit={handleCreateOfficerSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {createOfficerSuccess && (
              <Alert variant="success" title="Officer Provisioned">
                {createOfficerSuccess}
              </Alert>
            )}
            {createOfficerError && (
              <Alert variant="danger" title="Provisioning Failed">
                {createOfficerError}
              </Alert>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Officer Full Legal Name <span style={{ color: 'red' }}>*</span>
              </label>
              <Input
                placeholder="e.g. Vikram Singh (Junior Engineer)"
                value={newOfficerForm.fullName}
                onChange={(e) => setNewOfficerForm({ ...newOfficerForm, fullName: e.target.value })}
                fullWidth
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Official Government Email <span style={{ color: 'red' }}>*</span>
              </label>
              <Input
                type="email"
                placeholder="e.g. vikram.singh@civicpulse.in"
                value={newOfficerForm.email}
                onChange={(e) => setNewOfficerForm({ ...newOfficerForm, email: e.target.value })}
                fullWidth
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Initial Temporary Password <span style={{ color: 'red' }}>*</span>
              </label>
              <Input
                type="password"
                placeholder="Minimum 8 characters..."
                value={newOfficerForm.password}
                onChange={(e) => setNewOfficerForm({ ...newOfficerForm, password: e.target.value })}
                fullWidth
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Department / Operational Unit
              </label>
              <Input
                placeholder="e.g. Public Works (Roads & Drainage)"
                value={newOfficerForm.department}
                onChange={(e) => setNewOfficerForm({ ...newOfficerForm, department: e.target.value })}
                fullWidth
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Assigned Ward (Bhopal)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="85"
                  value={newOfficerForm.wardNumber}
                  onChange={(e) => setNewOfficerForm({ ...newOfficerForm, wardNumber: e.target.value })}
                  fullWidth
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Contact Phone
                </label>
                <Input
                  placeholder="+91 98930 12345"
                  value={newOfficerForm.phoneNumber}
                  onChange={(e) => setNewOfficerForm({ ...newOfficerForm, phoneNumber: e.target.value })}
                  fullWidth
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={createOfficerSaving}
              disabled={createOfficerSaving}
              style={{ marginTop: '0.5rem' }}
            >
              Provision Officer Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* -------------------------------------------------------------
          MODAL 3: EDIT OFFICER WARD & DEPARTMENT
          ------------------------------------------------------------- */}
      {editingUser && (
        <Modal
          isOpen={editOfficerModalOpen}
          onClose={() => setEditOfficerModalOpen(false)}
          title={`Edit Officer Profile: ${editingUser.full_name}`}
          footer={
            <Button variant="outline" size="md" onClick={() => setEditOfficerModalOpen(false)}>
              Close
            </Button>
          }
        >
          <form onSubmit={handleEditOfficerSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {editOfficerSuccess && (
                <Alert variant="success" title="Profile Updated">
                  {editOfficerSuccess}
                </Alert>
              )}
              {editOfficerError && (
                <Alert variant="danger" title="Update Failed">
                  {editOfficerError}
                </Alert>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Officer Name
                </label>
                <Input
                  value={editOfficerForm.fullName}
                  onChange={(e) => setEditOfficerForm({ ...editOfficerForm, fullName: e.target.value })}
                  fullWidth
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Department / Unit
                </label>
                <Input
                  value={editOfficerForm.department}
                  onChange={(e) => setEditOfficerForm({ ...editOfficerForm, department: e.target.value })}
                  fullWidth
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Assigned Bhopal Ward (1-85)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="85"
                    value={editOfficerForm.wardNumber}
                    onChange={(e) => setEditOfficerForm({ ...editOfficerForm, wardNumber: e.target.value })}
                    fullWidth
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Contact Phone
                  </label>
                  <Input
                    value={editOfficerForm.phoneNumber}
                    onChange={(e) => setEditOfficerForm({ ...editOfficerForm, phoneNumber: e.target.value })}
                    fullWidth
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={editOfficerSaving}
                disabled={editOfficerSaving}
                style={{ marginTop: '0.5rem' }}
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default AdminDashboard;
