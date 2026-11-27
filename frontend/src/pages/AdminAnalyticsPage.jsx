/**
 * CivicPulse - Admin Data Intelligence & Analytics Dashboard (Part 15).
 *
 * Professional municipal analytics console powered by real PostgreSQL data,
 * Pandas time-series aggregations, and interactive Plotly visualizations.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import PlotlyChart from '../components/charts/PlotlyChart';
import GeographicIntelligenceSection from '../components/analytics/GeographicIntelligenceSection';
import PredictiveIntelligenceSection from '../components/analytics/PredictiveIntelligenceSection';
import NotificationCenter from '../components/notifications/NotificationCenter';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Alert,
  Icon,
  Spinner,
} from '../components/common';

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'Pothole', label: 'Pothole & Damaged Road' },
  { value: 'Garbage', label: 'Garbage Overflow' },
  { value: 'Broken Streetlight', label: 'Broken Streetlight' },
  { value: 'Water Leakage', label: 'Water Leakage' },
  { value: 'Drainage', label: 'Drainage & Sewage' },
  { value: 'Other', label: 'Other Municipal Issues' },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Lifecycle Statuses' },
  { value: 'PENDING', label: 'Pending Triage' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const PRIORITY_OPTIONS = [
  { value: 'ALL', label: 'All Priority Levels' },
  { value: 'CRITICAL', label: '🚨 Critical Priority (80-100)' },
  { value: 'HIGH', label: '⚠️ High Priority (60-79)' },
  { value: 'MEDIUM', label: 'Medium Priority (30-59)' },
  { value: 'LOW', label: 'Low Priority (0-29)' },
];

const WARD_OPTIONS = [
  { value: 'ALL', label: 'All Bhopal Wards (1-85)' },
  { value: '12', label: 'Ward 12 - TT Nagar / New Market' },
  { value: '23', label: 'Ward 23 - Arera Colony / Habibganj' },
  { value: '45', label: 'Ward 45 - MP Nagar Zone 1 & 2' },
  { value: '31', label: 'Ward 31 - Kolar Road / Sarvdharm' },
  { value: '54', label: 'Ward 54 - Shahpura / Gulmohar' },
  { value: '7', label: 'Ward 7 - Old City / Royal Market' },
  { value: '62', label: 'Ward 62 - BHEL / Govindpura' },
  { value: '1', label: 'Ward 1 - Bairagarh' },
];

export function AdminAnalyticsPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  // Active view section
  const [activeViewMode, setActiveViewMode] = useState('trends'); // 'trends' | 'spatial' | 'all'

  // Filter state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('ALL');
  const [ward, setWard] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [interval, setInterval] = useState('daily'); // 'daily' | 'weekly' | 'monthly'

  // Data state
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch Analytics from API
  const fetchAnalytics = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await analyticsService.getDashboard(
        {
          startDate: startDate ? new Date(startDate).toISOString() : undefined,
          endDate: endDate ? new Date(endDate).toISOString() : undefined,
          category,
          ward: ward !== 'ALL' ? parseInt(ward, 10) : undefined,
          status,
          priority,
          interval,
        },
        token
      );
      setAnalyticsData(data);
    } catch (err) {
      console.error('Analytics load error:', err);
      setError(err.message || 'Failed to load municipal analytics intelligence.');
    } finally {
      setLoading(false);
    }
  }, [token, startDate, endDate, category, ward, status, priority, interval]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setCategory('ALL');
    setWard('ALL');
    setStatus('ALL');
    setPriority('ALL');
    setInterval('daily');
  };

  const kpis = analyticsData?.kpis || {
    total_complaints: 0,
    resolved_count: 0,
    pending_count: 0,
    in_progress_count: 0,
    rejected_count: 0,
    resolution_rate: 0.0,
    avg_resolution_hours: null,
    avg_resolution_days: null,
    critical_count: 0,
    high_count: 0,
    active_officers_count: 0,
  };

  // =========================================================================
  // PLOTLY CHART CONFIGURATIONS
  // =========================================================================

  // 1. Trends Over Time Chart
  const trendDates = (analyticsData?.trends || []).map((t) => t.date);
  const trendTotals = (analyticsData?.trends || []).map((t) => t.total);
  const trendResolved = (analyticsData?.trends || []).map((t) => t.resolved);

  const trendsChartData = [
    {
      x: trendDates,
      y: trendTotals,
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Registered Grievances',
      line: { color: '#0d9488', width: 3, shape: 'spline' },
      fill: 'tozeroy',
      fillcolor: 'rgba(13, 148, 136, 0.1)',
      marker: { size: 6, color: '#0d9488' },
    },
    {
      x: trendDates,
      y: trendResolved,
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Resolved Grievances',
      line: { color: '#10b981', width: 2.5, shape: 'spline', dash: 'dash' },
      marker: { size: 6, color: '#10b981' },
    },
  ];

  const trendsChartLayout = {
    title: { text: `Complaint Volume Trends (${interval.toUpperCase()})`, font: { size: 14, weight: 700 } },
    xaxis: { title: 'Timeline Period', gridcolor: '#f1f5f9', zerolinecolor: '#e2e8f0' },
    yaxis: { title: 'Grievance Count', gridcolor: '#f1f5f9', zerolinecolor: '#e2e8f0' },
    legend: { orientation: 'h', y: 1.15, x: 0 },
  };

  // 2. Category Distribution Donut Chart
  const categoryLabels = (analyticsData?.category_distribution || []).map((c) => c.label);
  const categoryValues = (analyticsData?.category_distribution || []).map((c) => c.count);
  const categoryColors = ['#0d9488', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

  const categoryChartData = [
    {
      labels: categoryLabels,
      values: categoryValues,
      type: 'pie',
      hole: 0.55,
      textinfo: 'percent+label',
      marker: { colors: categoryColors },
      hoverinfo: 'label+value+percent',
    },
  ];

  const categoryChartLayout = {
    title: { text: 'Breakdown by Problem Domain', font: { size: 14, weight: 700 } },
    showlegend: false,
    margin: { t: 40, r: 20, b: 20, l: 20 },
  };

  // 3. Status Distribution Bar Chart
  const statusLabels = (analyticsData?.status_distribution || []).map((s) => s.label);
  const statusValues = (analyticsData?.status_distribution || []).map((s) => s.count);
  const statusColorMap = {
    PENDING: '#f59e0b',
    UNDER_REVIEW: '#3b82f6',
    IN_PROGRESS: '#0d9488',
    RESOLVED: '#10b981',
    REJECTED: '#ef4444',
  };

  const statusChartData = [
    {
      x: statusLabels,
      y: statusValues,
      type: 'bar',
      marker: {
        color: statusLabels.map((s) => statusColorMap[s] || '#64748b'),
        borderRadius: 4,
      },
    },
  ];

  const statusChartLayout = {
    title: { text: 'Lifecycle Status Triage', font: { size: 14, weight: 700 } },
    xaxis: { title: 'Status' },
    yaxis: { title: 'Count', gridcolor: '#f1f5f9' },
    margin: { t: 40, r: 20, b: 40, l: 40 },
  };

  // 4. Urgency Priority Breakdown
  const urgencyLabels = (analyticsData?.urgency_distribution || []).map((u) => u.label);
  const urgencyValues = (analyticsData?.urgency_distribution || []).map((u) => u.count);
  const urgencyColorMap = {
    CRITICAL: '#dc2626',
    HIGH: '#ea580c',
    MEDIUM: '#0284c7',
    LOW: '#64748b',
  };

  const urgencyChartData = [
    {
      labels: urgencyLabels,
      values: urgencyValues,
      type: 'pie',
      hole: 0.55,
      textinfo: 'percent+label',
      marker: {
        colors: urgencyLabels.map((u) => urgencyColorMap[u] || '#94a3b8'),
      },
    },
  ];

  const urgencyChartLayout = {
    title: { text: 'Urgency Priority Severity Tiers', font: { size: 14, weight: 700 } },
    showlegend: false,
    margin: { t: 40, r: 20, b: 20, l: 20 },
  };

  // 5. Ward Density Bar Chart
  const wardNumbers = (analyticsData?.ward_distribution || []).map((w) => `Ward ${w.ward_number}`);
  const wardCounts = (analyticsData?.ward_distribution || []).map((w) => w.count);
  const wardResolvedCounts = (analyticsData?.ward_distribution || []).map((w) => w.resolved_count);

  const wardChartData = [
    {
      x: wardNumbers,
      y: wardCounts,
      type: 'bar',
      name: 'Total Complaints',
      marker: { color: '#0f172a' },
    },
    {
      x: wardNumbers,
      y: wardResolvedCounts,
      type: 'bar',
      name: 'Resolved',
      marker: { color: '#10b981' },
    },
  ];

  const wardChartLayout = {
    title: { text: 'Ward-Wise Grievance Volume & Resolution', font: { size: 14, weight: 700 } },
    barmode: 'group',
    xaxis: { title: 'Bhopal Municipal Ward' },
    yaxis: { title: 'Complaints', gridcolor: '#f1f5f9' },
    legend: { orientation: 'h', y: 1.15, x: 0 },
    margin: { t: 40, r: 20, b: 40, l: 40 },
  };

  // 6. Officer Performance Comparison
  const officerNames = (analyticsData?.officer_performance || []).map((o) => o.officer_name);
  const officerAssigned = (analyticsData?.officer_performance || []).map((o) => o.assigned_count);
  const officerResolved = (analyticsData?.officer_performance || []).map((o) => o.resolved_count);

  const officerChartData = [
    {
      x: officerNames,
      y: officerAssigned,
      type: 'bar',
      name: 'Assigned Work Orders',
      marker: { color: '#334155' },
    },
    {
      x: officerNames,
      y: officerResolved,
      type: 'bar',
      name: 'Resolved & Closed',
      marker: { color: '#14b8a6' },
    },
  ];

  const officerChartLayout = {
    title: { text: 'Field Engineer Productivity & Resolution Velocity', font: { size: 14, weight: 700 } },
    barmode: 'group',
    xaxis: { title: 'Field Officer' },
    yaxis: { title: 'Complaints Handled', gridcolor: '#f1f5f9' },
    legend: { orientation: 'h', y: 1.15, x: 0 },
    margin: { t: 40, r: 20, b: 40, l: 40 },
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--color-bg-subtle, #f8fafc)', paddingBottom: '3rem' }}>
      {/* Top Navbar */}
      <header className="cp-dashboard-header">
        <div className="cp-container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Link to="/admin/dashboard" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="cp-brand-logo">
                  <Icon name="pulse" size={18} />
                </div>
                <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--color-slate-900)' }}>
                  CivicPulse
                </span>
                <span className="cp-brand-badge">Admin Intelligence</span>
              </div>
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <NotificationCenter />
            <Link to="/admin/dashboard">
              <Button size="sm" variant="outline">
                ← Admin Console
              </Button>
            </Link>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="cp-container" style={{ marginTop: '1.75rem' }}>
        {/* Page Header */}
        <div style={{ marginBottom: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
            <span
              style={{
                backgroundColor: 'rgba(20, 184, 166, 0.15)',
                color: 'var(--color-teal-700)',
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.2rem 0.6rem',
                borderRadius: '4px',
              }}
            >
              POSTGRESQL & PANDAS ENGINE
            </span>
            <span style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
              Interactive Plotly Visualizations
            </span>
          </div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
            Municipal Data Intelligence & Analytics
          </h1>
          <p style={{ color: 'var(--color-slate-600)', fontSize: '0.95rem', margin: '0.4rem 0 0 0' }}>
            High-performance operational benchmarks, multi-interval trend analysis, and categorical distributions across all Bhopal municipal wards.
          </p>
        </div>

        {error && (
          <Alert variant="danger" title="Analytics Error" style={{ marginBottom: '1.5rem' }}>
            {error}
          </Alert>
        )}

        {/* View Mode Module Switcher */}
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <Button
            size="md"
            variant={activeViewMode === 'trends' ? 'primary' : 'outline'}
            onClick={() => setActiveViewMode('trends')}
            style={{ fontWeight: 700 }}
          >
            📊 Operational & Trend Analytics (Plotly)
          </Button>
          <Button
            size="md"
            variant={activeViewMode === 'spatial' ? 'primary' : 'outline'}
            onClick={() => setActiveViewMode('spatial')}
            style={{
              fontWeight: 700,
              borderLeft: activeViewMode === 'spatial' ? undefined : '3px solid #ef4444',
            }}
          >
            🗺️ Geographic Hotspots (PostGIS)
          </Button>
          <Button
            size="md"
            variant={activeViewMode === 'predictive' ? 'primary' : 'outline'}
            onClick={() => setActiveViewMode('predictive')}
            style={{
              fontWeight: 700,
              borderLeft: activeViewMode === 'predictive' ? undefined : '3px solid #0d9488',
            }}
          >
            🤖 Predictive Intelligence (Scikit-Learn)
          </Button>
          <Button
            size="md"
            variant={activeViewMode === 'all' ? 'primary' : 'ghost'}
            onClick={() => setActiveViewMode('all')}
            style={{ fontWeight: 600, color: 'var(--color-slate-600)' }}
          >
            👁️ Combined View
          </Button>
        </div>

        {/* -------------------------------------------------------------
            1. FILTER CONTROLS TOOLBAR
            ------------------------------------------------------------- */}
        <Card variant="bordered" style={{ padding: '1.25rem', marginBottom: '1.75rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.1rem' }}>⚙️</span>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
                Data Slice & Dimension Filters
              </h2>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {['daily', 'weekly', 'monthly'].map((intvl) => (
                <Button
                  key={intvl}
                  size="sm"
                  variant={interval === intvl ? 'primary' : 'outline'}
                  onClick={() => setInterval(intvl)}
                  style={{ textTransform: 'capitalize', fontSize: '0.78rem' }}
                >
                  {intvl} Trends
                </Button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '1rem',
              alignItems: 'flex-end',
            }}
          >
            {/* Start Date */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                From Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid var(--color-slate-300)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            {/* End Date */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                To Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid var(--color-slate-300)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            {/* Category */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                Problem Category
              </label>
              <Select
                options={CATEGORY_OPTIONS}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                fullWidth
              />
            </div>

            {/* Ward */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                Municipal Ward
              </label>
              <Select
                options={WARD_OPTIONS}
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                fullWidth
              />
            </div>

            {/* Status */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                Lifecycle Status
              </label>
              <Select
                options={STATUS_OPTIONS}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                fullWidth
              />
            </div>

            {/* Priority */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                Priority Tier
              </label>
              <Select
                options={PRIORITY_OPTIONS}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                fullWidth
              />
            </div>

            {/* Reset */}
            <div>
              <Button variant="outline" size="md" onClick={handleResetFilters} fullWidth>
                Reset Filters
              </Button>
            </div>
          </div>
        </Card>

        {/* -------------------------------------------------------------
            2. EXECUTIVE KPI CARDS & PLOTLY CHARTS (TRENDS VIEW)
            ------------------------------------------------------------- */}
        {(activeViewMode === 'trends' || activeViewMode === 'all') && (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '1.25rem',
                marginBottom: '2rem',
              }}
            >
          {/* Card 1: Total Volume */}
          <Card variant="bordered" style={{ padding: '1.25rem', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase' }}>
                Total Grievances
              </span>
              <span style={{ fontSize: '1.25rem' }}>📋</span>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem' }}>
              {kpis.total_complaints}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              {kpis.pending_count} pending · {kpis.in_progress_count} in progress
            </div>
          </Card>

          {/* Card 2: Resolution Efficiency */}
          <Card variant="bordered" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase' }}>
                Resolution Rate
              </span>
              <span style={{ fontSize: '1.25rem' }}>⚡</span>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#047857', marginTop: '0.35rem' }}>
              {kpis.resolution_rate}%
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              {kpis.resolved_count} out of {kpis.total_complaints} issues closed
            </div>
          </Card>

          {/* Card 3: Avg Resolution Turnaround */}
          <Card variant="bordered" style={{ padding: '1.25rem', borderLeft: '4px solid #3b82f6' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase' }}>
                Avg Resolution Time
              </span>
              <span style={{ fontSize: '1.25rem' }}>⏱️</span>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-navy-800)', marginTop: '0.35rem' }}>
              {kpis.avg_resolution_hours !== null ? `${kpis.avg_resolution_hours}h` : 'N/A'}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              {kpis.avg_resolution_days !== null ? `Approx ${kpis.avg_resolution_days} days` : 'No closed cases yet'}
            </div>
          </Card>

          {/* Card 4: Critical Safety Alerts */}
          <Card variant="bordered" style={{ padding: '1.25rem', borderLeft: '4px solid #dc2626' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase' }}>
                Critical Safety Alerts
              </span>
              <span style={{ fontSize: '1.25rem' }}>🚨</span>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#b91c1c', marginTop: '0.35rem' }}>
              {kpis.critical_count}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              Urgency score 80–100 · {kpis.high_count} High
            </div>
          </Card>

          {/* Card 5: Field Force */}
          <Card variant="bordered" style={{ padding: '1.25rem', borderLeft: '4px solid #0d9488' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase' }}>
                Active Engineers
              </span>
              <span style={{ fontSize: '1.25rem' }}>👷</span>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-teal-800)', marginTop: '0.35rem' }}>
              {kpis.active_officers_count}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              Field engineers on duty across wards
            </div>
          </Card>
        </div>

        {/* -------------------------------------------------------------
            3. INTERACTIVE PLOTLY VISUALIZATIONS GRID
            ------------------------------------------------------------- */}
        {loading ? (
          <Card variant="bordered" style={{ padding: '4rem', textAlign: 'center' }}>
            <Spinner size="lg" />
            <div style={{ marginTop: '1rem', color: 'var(--color-slate-600)', fontWeight: 600 }}>
              Crunching PostgreSQL aggregations & Plotly series...
            </div>
          </Card>
        ) : kpis.total_complaints === 0 ? (
          <div className="cp-empty-state-box">
            <div className="cp-empty-icon">📊</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-slate-800)', marginBottom: '0.5rem' }}>
              No Complaints Match Your Filter Criteria
            </h3>
            <p style={{ color: 'var(--color-slate-500)', maxWidth: '450px', margin: '0 auto 1.5rem auto' }}>
              No records found matching the specified date range, ward, or category. Try clearing or expanding your filters.
            </p>
            <Button variant="primary" size="md" onClick={handleResetFilters}>
              Clear All Filters
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
            {/* Row 1: Trends Over Time (Full Width) */}
            <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
              <PlotlyChart
                data={trendsChartData}
                layout={trendsChartLayout}
                style={{ minHeight: '380px' }}
              />
            </Card>

            {/* Row 2: Category & Status Breakdown (2 Columns) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.75rem' }}>
              <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
                <PlotlyChart
                  data={categoryChartData}
                  layout={categoryChartLayout}
                  style={{ minHeight: '340px' }}
                />
              </Card>

              <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
                <PlotlyChart
                  data={statusChartData}
                  layout={statusChartLayout}
                  style={{ minHeight: '340px' }}
                />
              </Card>
            </div>

            {/* Row 3: Urgency Priority Breakdown & Ward Density (2 Columns) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.75rem' }}>
              <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
                <PlotlyChart
                  data={urgencyChartData}
                  layout={urgencyChartLayout}
                  style={{ minHeight: '340px' }}
                />
              </Card>

              <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
                <PlotlyChart
                  data={wardChartData}
                  layout={wardChartLayout}
                  style={{ minHeight: '340px' }}
                />
              </Card>
            </div>

            {/* Row 4: Field Officer Operational Benchmarks (Full Width) */}
            <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
              <PlotlyChart
                data={officerChartData}
                layout={officerChartLayout}
                style={{ minHeight: '380px' }}
              />
            </Card>
          </div>
        )}
      </>
    )}

    {/* -------------------------------------------------------------
        3. GEOGRAPHIC HOTSPOT & RECURRING ISSUE INTELLIGENCE (PART 16)
        ------------------------------------------------------------- */}
    {(activeViewMode === 'spatial' || activeViewMode === 'all') && (
      <GeographicIntelligenceSection
        token={token}
        dateFrom={startDate ? new Date(startDate).toISOString() : null}
        dateTo={endDate ? new Date(endDate).toISOString() : null}
        category={category}
        ward={ward}
      />
    )}

    {/* -------------------------------------------------------------
        4. MACHINE LEARNING & PREDICTIVE INTELLIGENCE (PART 17)
        ------------------------------------------------------------- */}
    {(activeViewMode === 'predictive' || activeViewMode === 'all') && (
      <PredictiveIntelligenceSection token={token} />
    )}
  </div>
</div>
);
}

export default AdminAnalyticsPage;
