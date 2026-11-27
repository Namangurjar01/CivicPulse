import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { useAuth } from '../context/AuthContext';
import {
  Button,
  Badge,
  Modal,
  Alert,
  Icon,
} from '../components/common';

export function LandingPage({ onToggleDesignSystem = null }) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [modalState, setModalState] = useState({
    isOpen: false,
    title: '',
    message: '',
    badge: '',
  });

  const handleAction = (type) => {
    switch (type) {
      case 'report':
        if (isAuthenticated) {
          navigate(user.role === 'OFFICER' ? '/officer/dashboard' : '/citizen/report');
        } else {
          navigate('/login', { state: { from: { pathname: '/citizen/report' } } });
        }
        break;
      case 'dashboard':
        if (isAuthenticated) {
          if (user.role === 'OFFICER') navigate('/officer/dashboard');
          else if (user.role === 'ADMIN') navigate('/admin/dashboard');
          else navigate('/citizen/dashboard');
        } else {
          navigate('/login');
        }
        break;
      case 'login':
        navigate('/login');
        break;
      case 'get-started':
        navigate('/register');
        break;
      default:
        break;
    }
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 1. Navbar */}
      <Navbar onAuthClick={handleAction} />

      <main style={{ flex: 1 }}>
        {/* 2. Hero Section */}
        <section id="home" className="cp-hero-section">
          <div className="cp-container">
            <div className="cp-hero-grid">
              {/* Left Content */}
              <div className="cp-hero-content">
                <div className="cp-hero-eyebrow">
                  <Badge variant="primary" size="md" hasDot>
                    Bhopal Municipal Redressal Platform
                  </Badge>
                  <Badge variant="neutral" size="md">
                    WGS84 PostGIS Enabled
                  </Badge>
                </div>

                <h1 className="cp-hero-title">
                  Building Better Cities, One Report at a Time.
                </h1>

                <p className="cp-hero-subtitle">
                  CivicPulse bridges the gap between Bhopal residents and municipal authorities.
                  Report potholes, garbage overflow, broken streetlights, or drainage failures
                  with exact GPS coordinates and track verified resolutions in real time.
                </p>

                <div className="cp-hero-ctas">
                  <Button
                    size="lg"
                    variant="primary"
                    onClick={() => handleAction('report')}
                    iconLeft={<Icon name="plus" size={18} />}
                  >
                    Report an Issue
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => handleAction('dashboard')}
                    iconRight={<Icon name="arrow-right" size={18} />}
                  >
                    Explore Dashboard
                  </Button>
                </div>

                {/* Trust Points */}
                <div className="cp-hero-trust-row">
                  <div className="cp-trust-item">
                    <Icon name="check-circle" size={16} style={{ color: 'var(--color-success-600)' }} />
                    <span>85 Administrative Wards Mapped</span>
                  </div>
                  <div className="cp-trust-item">
                    <Icon name="shield" size={16} style={{ color: 'var(--color-accent-600)' }} />
                    <span>Photo Proof Verified Redressal</span>
                  </div>
                  <div className="cp-trust-item">
                    <Icon name="clock" size={16} style={{ color: 'var(--color-primary-600)' }} />
                    <span>SLA-Bound Department Workflows</span>
                  </div>
                </div>
              </div>

              {/* Right Civic-Tech Visual Component */}
              <div className="cp-hero-visual-card">
                <div className="cp-map-grid-bg" />
                <div className="cp-radar-pulse-ring" />

                <div className="cp-visual-topbar">
                  <div className="cp-flex cp-items-center cp-gap-2">
                    <span className="cp-badge-dot" style={{ backgroundColor: '#22c55e', width: '8px', height: '8px' }} />
                    <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.02em' }}>
                      BHOPAL LIVE RADAR TELEMETRY
                    </span>
                  </div>
                  <Badge variant="neutral" size="sm" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none' }}>
                    Zone 2 · Ward 42
                  </Badge>
                </div>

                {/* Mock Active Issue Geotag Card */}
                <div className="cp-mock-issue-card">
                  <div className="cp-flex cp-items-center cp-justify-between" style={{ marginBottom: '8px' }}>
                    <div className="cp-flex cp-items-center cp-gap-2">
                      <Icon name="road" size={16} style={{ color: 'var(--color-accent-400)' }} />
                      <span style={{ fontWeight: 600, fontSize: '14px' }}>Deep Road Pothole</span>
                    </div>
                    <Badge variant="warning" size="sm" hasDot>
                      IN PROGRESS
                    </Badge>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--color-slate-300)', marginBottom: '10px' }}>
                    Near Chetak Bridge Underpass, Maharana Pratap Nagar, Bhopal
                  </p>
                  <div className="cp-flex cp-items-center cp-justify-between" style={{ fontSize: '11px', color: 'var(--color-slate-400)' }}>
                    <span>GPS: 23.2599° N, 77.4126° E</span>
                    <span style={{ color: 'var(--color-accent-400)', fontWeight: 500 }}>SLA: 18h remaining</span>
                  </div>
                </div>

                {/* Second Mock Notification Card */}
                <div className="cp-mock-issue-card" style={{ background: 'rgba(15, 23, 42, 0.75)' }}>
                  <div className="cp-flex cp-items-center cp-justify-between" style={{ marginBottom: '6px' }}>
                    <div className="cp-flex cp-items-center cp-gap-2">
                      <Icon name="check-circle" size={15} style={{ color: '#22c55e' }} />
                      <span style={{ fontWeight: 600, fontSize: '13px' }}>Water Pipeline Leakage Fixed</span>
                    </div>
                    <Badge variant="success" size="sm">RESOLVED</Badge>
                  </div>
                  <p style={{ fontSize: '11px', color: 'var(--color-slate-400)' }}>
                    E-7 Arera Colony · Photo evidence validated by Ward Engineer
                  </p>
                </div>

                {/* Bottom Telemetry Counters */}
                <div className="cp-visual-footer-metrics">
                  <div className="cp-mini-metric">
                    <div style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--color-slate-400)', marginBottom: '2px' }}>
                      Active Hotspots
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-accent-400)' }}>
                      07 Clusters
                    </div>
                  </div>
                  <div className="cp-mini-metric">
                    <div style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--color-slate-400)', marginBottom: '2px' }}>
                      Today's Dispatch
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 700, color: '#ffffff' }}>
                      42 Teams
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Problem Categories Section */}
        <section id="categories" className="cp-section" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="cp-container">
            <div className="cp-section-header">
              <div className="cp-section-eyebrow">Civic Problem Domains</div>
              <h2 className="cp-section-title">Common Civic Grievance Categories</h2>
              <p className="cp-section-desc">
                Standardized problem classifications automatically route tickets to the appropriate
                Bhopal Municipal Corporation department with defined Service Level Agreements (SLAs).
              </p>
            </div>

            <div className="cp-grid cp-grid-cols-1 cp-grid-cols-2-sm cp-grid-cols-3" style={{ marginBottom: '1.5rem' }}>
              {/* Category 1: Potholes */}
              <div className="cp-category-card">
                <div className="cp-category-icon-box" style={{ backgroundColor: 'var(--color-primary-50)', color: 'var(--color-primary-700)' }}>
                  <Icon name="road" size={24} />
                </div>
                <h3 className="cp-category-title">Potholes & Damaged Roads</h3>
                <p className="cp-category-desc">
                  Report asphalt craters, dangerous road depressions, uneven surfaces, and damaged pavements
                  causing vehicular transit hazard and accidents.
                </p>
                <div className="cp-category-meta">
                  <span>Standard SLA: 48 Hours</span>
                  <Badge variant="primary" size="sm">Road Works</Badge>
                </div>
              </div>

              {/* Category 2: Garbage */}
              <div className="cp-category-card">
                <div className="cp-category-icon-box" style={{ backgroundColor: 'var(--color-accent-50)', color: 'var(--color-accent-700)' }}>
                  <Icon name="trash" size={24} />
                </div>
                <h3 className="cp-category-title">Garbage & Solid Waste</h3>
                <p className="cp-category-desc">
                  Report overflowing public dumpsters, uncollected residential waste heaps, illegal dumping
                  in open plots, and missed door-to-door sanitation rounds.
                </p>
                <div className="cp-category-meta">
                  <span>Standard SLA: 24 Hours</span>
                  <Badge variant="success" size="sm">Sanitation</Badge>
                </div>
              </div>

              {/* Category 3: Streetlights */}
              <div className="cp-category-card">
                <div className="cp-category-icon-box" style={{ backgroundColor: 'var(--color-warning-50)', color: 'var(--color-warning-700)' }}>
                  <Icon name="lightbulb" size={24} />
                </div>
                <h3 className="cp-category-title">Broken Streetlights</h3>
                <p className="cp-category-desc">
                  Flag non-functioning sodium/LED poles, exposed electrical wiring, sparking junctions,
                  and unlit public streets compromising safety at night.
                </p>
                <div className="cp-category-meta">
                  <span>Standard SLA: 36 Hours</span>
                  <Badge variant="warning" size="sm">Electrical</Badge>
                </div>
              </div>

              {/* Category 4: Water Leakage */}
              <div className="cp-category-card">
                <div className="cp-category-icon-box" style={{ backgroundColor: 'var(--color-info-50)', color: 'var(--color-info-700)' }}>
                  <Icon name="droplet" size={24} />
                </div>
                <h3 className="cp-category-title">Water Pipeline Leakages</h3>
                <p className="cp-category-desc">
                  Report ruptured potable water mains, low-pressure supply disruption, valve leakages,
                  and contaminated drinking water pipeline infiltration.
                </p>
                <div className="cp-category-meta">
                  <span>Standard SLA: 24 Hours</span>
                  <Badge variant="info" size="sm">Water Works</Badge>
                </div>
              </div>

              {/* Category 5: Drainage & Sewage */}
              <div className="cp-category-card" style={{ gridColumn: 'span 1' }}>
                <div className="cp-category-icon-box" style={{ backgroundColor: 'var(--color-danger-50)', color: 'var(--color-danger-700)' }}>
                  <Icon name="drain" size={24} />
                </div>
                <h3 className="cp-category-title">Drainage & Sewage Overflow</h3>
                <p className="cp-category-desc">
                  Address blocked stormwater gutters, manhole cover damage, raw sewage backflow,
                  and localized monsoon waterlogging on streets.
                </p>
                <div className="cp-category-meta">
                  <span>Standard SLA: 24 Hours</span>
                  <Badge variant="danger" size="sm">Drainage</Badge>
                </div>
              </div>

              {/* Fast Report Prompt Card */}
              <div
                className="cp-category-card"
                style={{
                  background: 'linear-gradient(135deg, var(--color-primary-900), var(--color-accent-700))',
                  color: '#ffffff',
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                }}
              >
                <Badge variant="neutral" size="sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', marginBottom: '12px' }}>
                  Fast Grievance Filing
                </Badge>
                <h3 style={{ color: '#ffffff', fontSize: '1.25rem', marginBottom: '8px' }}>
                  Encountered an Unlisted Issue?
                </h3>
                <p style={{ color: 'var(--color-slate-200)', fontSize: '0.875rem', marginBottom: '16px' }}>
                  Submit a photo and GPS location. Our NLP classification model automatically tags and routes your issue.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleAction('report')}
                  style={{ background: '#ffffff', color: 'var(--color-primary-900)', border: 'none' }}
                >
                  File Complaint Now
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. How It Works Section */}
        <section id="how-it-works" className="cp-section">
          <div className="cp-container">
            <div className="cp-section-header">
              <div className="cp-section-eyebrow">Redressal Process</div>
              <h2 className="cp-section-title">How CivicPulse Works</h2>
              <p className="cp-section-desc">
                From problem identification to verified municipal resolution in three clear, accountable steps.
              </p>
            </div>

            <div className="cp-steps-grid">
              {/* Step 1 */}
              <div className="cp-step-card">
                <div className="cp-step-badge">01</div>
                <h3 className="cp-step-title">Report an Issue</h3>
                <p className="cp-step-desc">
                  Spot a civic failure in your neighborhood. Drop an accurate pin on the interactive Leaflet map,
                  attach a real-time photo as proof, and submit the ticket in under a minute without paperwork.
                </p>
              </div>

              {/* Step 2 */}
              <div className="cp-step-card">
                <div className="cp-step-badge">02</div>
                <h3 className="cp-step-title">Authorities Review It</h3>
                <p className="cp-step-desc">
                  PostGIS coordinates automatically match municipal ward boundary polygons. The grievance
                  routes immediately into the assigned ward engineer's queue with an enforced SLA countdown.
                </p>
              </div>

              {/* Step 3 */}
              <div className="cp-step-card">
                <div className="cp-step-badge">03</div>
                <h3 className="cp-step-title">Track Resolution</h3>
                <p className="cp-step-desc">
                  Monitor the real-time status progression from inspection to repair. Closing a ticket strictly
                  requires field engineers to upload photographic proof of completed work for public audit.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Features Section */}
        <section id="features" className="cp-section" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="cp-container">
            <div className="cp-section-header">
              <div className="cp-section-eyebrow">Platform Capabilities</div>
              <h2 className="cp-section-title">Built for Transparency & Civic Impact</h2>
              <p className="cp-section-desc">
                Engineered with enterprise-grade geospatial analysis, strict audit logging, and predictive intelligence.
              </p>
            </div>

            <div className="cp-features-grid">
              {/* Feature 1 */}
              <div className="cp-feature-card">
                <div className="cp-feature-icon-box">
                  <Icon name="check-circle" size={24} />
                </div>
                <div>
                  <h3 className="cp-feature-title">Transparent Complaint Tracking</h3>
                  <p className="cp-feature-desc">
                    Every state transition is stored in an immutable audit history log. Citizens view exact timestamps,
                    assigned officer names, and before-and-after photo comparisons.
                  </p>
                </div>
              </div>

              {/* Feature 2 */}
              <div className="cp-feature-card">
                <div className="cp-feature-icon-box" style={{ backgroundColor: 'var(--color-accent-50)', color: 'var(--color-accent-700)' }}>
                  <Icon name="map-pin" size={24} />
                </div>
                <div>
                  <h3 className="cp-feature-title">Location-Based Spatial Reporting</h3>
                  <p className="cp-feature-desc">
                    Native PostGIS geospatial indexing links complaints directly with municipal ward boundaries
                    and detects nearby duplicate complaints within a 100-meter radius.
                  </p>
                </div>
              </div>

              {/* Feature 3 */}
              <div className="cp-feature-card">
                <div className="cp-feature-icon-box" style={{ backgroundColor: 'var(--color-primary-50)', color: 'var(--color-primary-700)' }}>
                  <Icon name="chart" size={24} />
                </div>
                <div>
                  <h3 className="cp-feature-title">Smart Hotspot Analytics</h3>
                  <p className="cp-feature-desc">
                    Unsupervised DBSCAN spatial clustering identifies recurring infrastructure failure pockets across
                    Bhopal, shifting city maintenance from reactive patching to proactive budgeting.
                  </p>
                </div>
              </div>

              {/* Feature 4 */}
              <div className="cp-feature-card">
                <div className="cp-feature-icon-box" style={{ backgroundColor: 'var(--color-warning-50)', color: 'var(--color-warning-700)' }}>
                  <Icon name="clock" size={24} />
                </div>
                <div>
                  <h3 className="cp-feature-title">Faster SLA-Bound Response</h3>
                  <p className="cp-feature-desc">
                    Automated priority escalation triggers alerts when SLA deadlines approach, ensuring citizen
                    grievances cannot be quietly ignored or buried in bureaucratic backlog.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Statistics Section (Clearly Labelled Demo Figures) */}
        <section id="stats" className="cp-section">
          <div className="cp-container">
            <div className="cp-stats-banner">
              <div className="cp-stats-header">
                <div className="cp-stats-tag">
                  <span className="cp-badge-dot" style={{ backgroundColor: 'var(--color-accent-400)' }} />
                  Platform Telemetry Benchmark
                </div>
                <h2 className="cp-stats-title">Simulated Citywide Performance</h2>
                <p style={{ color: 'var(--color-slate-300)', maxWidth: '640px', margin: '0 auto', fontSize: 'var(--font-size-sm)' }}>
                  Demonstrating the municipal dashboard aggregation capabilities for Bhopal's 85 administrative wards.
                </p>
              </div>

              <div className="cp-stats-grid">
                <div className="cp-stat-box">
                  <div className="cp-stat-box-value">1,428</div>
                  <div className="cp-stat-box-label">Demonstration Reports</div>
                  <div className="cp-stat-box-note">Simulated citizen tickets</div>
                </div>

                <div className="cp-stat-box">
                  <div className="cp-stat-box-value">94.2%</div>
                  <div className="cp-stat-box-label">SLA Compliance Rate</div>
                  <div className="cp-stat-box-note">Resolved before deadline</div>
                </div>

                <div className="cp-stat-box">
                  <div className="cp-stat-box-value">85</div>
                  <div className="cp-stat-box-label">Municipal Wards</div>
                  <div className="cp-stat-box-note">PostGIS boundaries active</div>
                </div>

                <div className="cp-stat-box">
                  <div className="cp-stat-box-value">24.6h</div>
                  <div className="cp-stat-box-label">Avg. Resolution Time</div>
                  <div className="cp-stat-box-note">48h maximum SLA threshold</div>
                </div>
              </div>

              <div className="cp-demo-disclaimer">
                <Icon name="info" size={16} />
                <span>
                  <strong>Notice:</strong> The metrics shown above are demo benchmark figures for testing UI visualization
                  and telemetry rendering. Real civic data will synchronize once authentication and officer portals are deployed.
                </span>
              </div>
            </div>

            {/* Optional Design System Switcher Pill */}
            {onToggleDesignSystem && (
              <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onToggleDesignSystem}
                  iconLeft={<Icon name="layers" size={14} />}
                >
                  View Component Design System (Part 5 Preview)
                </Button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 7. Footer */}
      <Footer />

      {/* Informative Modal */}
      <Modal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        title={modalState.title}
        footer={
          <Button variant="primary" size="md" onClick={closeModal}>
            Understood
          </Button>
        }
      >
        <div style={{ marginBottom: '1rem' }}>
          {modalState.badge && (
            <Badge variant="primary" size="sm" style={{ marginBottom: '0.75rem' }}>
              {modalState.badge}
            </Badge>
          )}
          <p style={{ color: 'var(--color-slate-600)', lineHeight: 1.6 }}>
            {modalState.message}
          </p>
        </div>
        <Alert variant="info" title="Current Roadmap Status">
          We have completed Part 5 (Design System) and Part 6 (Landing Page & Navigation).
          Backend database integration (PostgreSQL 19 + PostGIS) is initialized and awaiting user models in Part 7.
        </Alert>
      </Modal>
    </div>
  );
}

export default LandingPage;
