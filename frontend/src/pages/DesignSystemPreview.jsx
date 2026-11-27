import React, { useState } from 'react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  StatCard,
  Badge,
  Input,
  Select,
  Textarea,
  Alert,
  Modal,
  Spinner,
  Skeleton,
  Icon,
} from '../components/common';
import Navbar from '../components/layout/Navbar';

export function DesignSystemPreview() {
  const [activeTab, setActiveTab] = useState('overview');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoadingButton, setIsLoadingButton] = useState(false);
  const [dismissedAlert, setDismissedAlert] = useState(false);
  const [sampleInputVal, setSampleInputVal] = useState('Bhopal Ward 42 - MP Nagar');
  const [hasError, setHasError] = useState(false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Navbar */}
      <Navbar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main Content Area */}
      <main className="cp-container cp-section" style={{ flex: 1 }}>
        {/* Header Hero */}
        <div style={{ marginBottom: '2.5rem' }}>
          <div className="cp-flex cp-items-center cp-gap-2" style={{ marginBottom: '0.75rem' }}>
            <Badge variant="primary" size="md" hasDot>
              Part 5: UI Design System
            </Badge>
            <Badge variant="neutral" size="md">
              Bhopal Municipal Edition
            </Badge>
          </div>
          <h1>CivicPulse Design System</h1>
          <p style={{ fontSize: 'var(--font-size-md)', marginTop: '0.5rem', maxWidth: '780px' }}>
            A unified, accessible, and high-contrast design language engineered for civic grievance
            redressal, spatial problem tracking, and citywide telemetry across Bhopal.
          </p>
        </div>

        {/* Section 1: Color Tokens & Brand Palette */}
        {(activeTab === 'overview' || activeTab === 'all') && (
          <section style={{ marginBottom: '3rem' }}>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2>1. Visual Identity & Color Palette</h2>
              <p>Municipal authority navy paired with environmental teal and high-contrast semantic tones.</p>
            </div>

            <div className="cp-grid cp-grid-cols-1 cp-grid-cols-2-sm cp-grid-cols-4">
              <div className="cp-stat-card" style={{ borderLeft: '4px solid var(--color-primary-900)' }}>
                <div style={{ height: '36px', background: 'var(--color-primary-900)', borderRadius: '6px', marginBottom: '8px' }}></div>
                <div className="cp-stat-label">Primary Navy</div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>#1E3A8A</div>
                <div className="cp-stat-meta">Municipal trust & authority</div>
              </div>

              <div className="cp-stat-card" style={{ borderLeft: '4px solid var(--color-accent-600)' }}>
                <div style={{ height: '36px', background: 'var(--color-accent-600)', borderRadius: '6px', marginBottom: '8px' }}></div>
                <div className="cp-stat-label">Accent Teal</div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>#0D9488</div>
                <div className="cp-stat-meta">Intelligence & public health</div>
              </div>

              <div className="cp-stat-card" style={{ borderLeft: '4px solid var(--color-success-600)' }}>
                <div style={{ height: '36px', background: 'var(--color-success-600)', borderRadius: '6px', marginBottom: '8px' }}></div>
                <div className="cp-stat-label">Success Emerald</div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>#16A34A</div>
                <div className="cp-stat-meta">Resolved / SLA compliant</div>
              </div>

              <div className="cp-stat-card" style={{ borderLeft: '4px solid var(--color-danger-600)' }}>
                <div style={{ height: '36px', background: 'var(--color-danger-600)', borderRadius: '6px', marginBottom: '8px' }}></div>
                <div className="cp-stat-label">Urgent Rose</div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>#DC2626</div>
                <div className="cp-stat-meta">Critical hazard / SLA breach</div>
              </div>
            </div>
          </section>
        )}

        {/* Section 2: Core Components (Buttons, Badges, Cards) */}
        {(activeTab === 'components' || activeTab === 'overview' || activeTab === 'all') && (
          <section style={{ marginBottom: '3rem' }}>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2>2. Buttons & Badges</h2>
              <p>Actionable components with hover, active, focus, disabled, and loading states.</p>
            </div>

            <Card style={{ marginBottom: '2rem' }}>
              <CardHeader>
                <div>
                  <CardTitle>Button Variants & States</CardTitle>
                  <CardDescription>Primary, Secondary, Outline, Ghost, Success, and Danger</CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsLoadingButton(!isLoadingButton)}
                >
                  {isLoadingButton ? 'Reset Spinner' : 'Toggle Loading State'}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="cp-flex cp-flex-wrap cp-gap-3" style={{ marginBottom: '1.5rem' }}>
                  <Button variant="primary" isLoading={isLoadingButton}>
                    Primary Button
                  </Button>
                  <Button variant="secondary">Secondary Button</Button>
                  <Button variant="outline">Outline Button</Button>
                  <Button variant="ghost">Ghost Button</Button>
                  <Button variant="success" iconLeft={<Icon name="check" size={16} />}>
                    Mark Resolved
                  </Button>
                  <Button variant="danger" iconLeft={<Icon name="alert-triangle" size={16} />}>
                    Escalate Issue
                  </Button>
                  <Button variant="primary" isDisabled>
                    Disabled Button
                  </Button>
                </div>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '1.25rem' }}>
                  <div className="cp-stat-label" style={{ marginBottom: '8px' }}>Button Sizing Scale</div>
                  <div className="cp-flex cp-items-center cp-flex-wrap cp-gap-3">
                    <Button size="sm" variant="primary">Small (32px)</Button>
                    <Button size="md" variant="primary">Medium (40px)</Button>
                    <Button size="lg" variant="primary">Large (48px)</Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Badges Display */}
            <Card style={{ marginBottom: '2rem' }}>
              <CardHeader>
                <CardTitle>Status Badges & Civic Tags</CardTitle>
                <CardDescription>Color-coded state indicators for complaint tickets</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="cp-flex cp-flex-wrap cp-gap-3">
                  <Badge variant="primary" hasDot size="md">SUBMITTED</Badge>
                  <Badge variant="info" hasDot size="md">WARD ASSIGNED</Badge>
                  <Badge variant="warning" hasDot size="md">IN PROGRESS</Badge>
                  <Badge variant="success" hasDot size="md">RESOLVED</Badge>
                  <Badge variant="danger" hasDot size="md">SLA BREACHED</Badge>
                  <Badge variant="neutral" size="md">ZONE 3 - MP NAGAR</Badge>
                  <Badge variant="neutral" size="sm">ROADS & DRAINAGE</Badge>
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        {/* Section 3: Metric Stat Cards & Container Cards */}
        {(activeTab === 'components' || activeTab === 'overview' || activeTab === 'all') && (
          <section style={{ marginBottom: '3rem' }}>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2>3. Card Containers & Metric Widgets</h2>
              <p>Modular card containers supporting interactive states and civic analytics counters.</p>
            </div>

            <div className="cp-grid cp-grid-cols-1 cp-grid-cols-3" style={{ marginBottom: '1.5rem' }}>
              <StatCard
                label="Total Bhopal Complaints"
                value="1,428"
                meta="Across 85 Wards"
                badge={<Badge variant="primary" size="sm">+12% this week</Badge>}
                icon={<Icon name="building" size={20} />}
              />
              <StatCard
                label="Avg Resolution Turnaround"
                value="28.4 hrs"
                meta="SLA Target: 48.0 hrs"
                badge={<Badge variant="success" size="sm" hasDot>94% Compliant</Badge>}
                icon={<Icon name="shield" size={20} />}
              />
              <StatCard
                label="Identified Hotspots"
                value="7 Clusters"
                meta="DBSCAN Detection Radius: 300m"
                badge={<Badge variant="danger" size="sm" hasDot>Action Required</Badge>}
                icon={<Icon name="map-pin" size={20} />}
              />
            </div>

            <Card isInteractive>
              <CardHeader>
                <div>
                  <CardTitle>Interactive Ward Investigation Card</CardTitle>
                  <CardDescription>Cards elevate smoothly on hover with accessible focus outline</CardDescription>
                </div>
                <Badge variant="warning" hasDot>Triage Queue</Badge>
              </CardHeader>
              <CardContent>
                <p>
                  Demonstrates the standard container used for complaint cards, spatial ward details,
                  and resolution proof submissions. Elevation, borders, and spacing adapt responsively.
                </p>
              </CardContent>
              <CardFooter>
                <Button size="sm" variant="ghost">Dismiss</Button>
                <Button size="sm" variant="primary">Inspect Location</Button>
              </CardFooter>
            </Card>
          </section>
        )}

        {/* Section 4: Form Inputs & Validation */}
        {(activeTab === 'forms' || activeTab === 'overview' || activeTab === 'all') && (
          <section style={{ marginBottom: '3rem' }}>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2>4. Form Controls & Validation States</h2>
              <p>Form inputs with accessible labels, icons, error handling, and helper messaging.</p>
            </div>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Form Elements Preview</CardTitle>
                  <CardDescription>Interactive test for validation states</CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setHasError(!hasError)}
                >
                  {hasError ? 'Clear Error State' : 'Simulate Validation Error'}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="cp-grid cp-grid-cols-1 cp-grid-cols-2">
                  <Input
                    label="Grievance Landmark / Locality"
                    placeholder="e.g. Near Chetak Bridge, Zone 2"
                    value={sampleInputVal}
                    onChange={(e) => setSampleInputVal(e.target.value)}
                    iconLeft={<Icon name="map-pin" size={18} />}
                    isRequired
                    error={hasError ? 'Please specify a valid street location or GPS pin.' : undefined}
                    helperText="Enter the nearest landmark to assist field engineer dispatch."
                  />

                  <Select
                    label="Municipal Problem Category"
                    isRequired
                    placeholder="Select civic problem category..."
                    options={[
                      { value: 'potholes', label: 'Potholes & Damaged Road Works' },
                      { value: 'garbage', label: 'Solid Waste & Overflowing Dumps' },
                      { value: 'streetlights', label: 'Broken Streetlights / Electrical Hazard' },
                      { value: 'water_leakage', label: 'Water Pipeline Leakage / Contamination' },
                      { value: 'drainage', label: 'Drainage Blockage / Sewage Overflow' },
                    ]}
                    helperText="Category routes tickets automatically to the responsible department."
                  />
                </div>

                <Textarea
                  label="Detailed Problem Description"
                  rows={3}
                  placeholder="Provide details about the issue severity, duration, and safety hazard..."
                  helperText="Citizens can upload photos and geotag the exact location."
                />
              </CardContent>
            </Card>
          </section>
        )}

        {/* Section 5: Feedback, Alerts & Modals */}
        {(activeTab === 'feedback' || activeTab === 'overview' || activeTab === 'all') && (
          <section style={{ marginBottom: '3rem' }}>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2>5. Alerts, Feedback & Modal Dialogs</h2>
              <p>Accessible status banners, backdrop-blurred dialogs, and loading animations.</p>
            </div>

            <div className="cp-flex cp-flex-col cp-gap-3" style={{ marginBottom: '2rem' }}>
              {!dismissedAlert && (
                <Alert
                  variant="info"
                  title="Bhopal Municipal Corporation Advisory"
                  onClose={() => setDismissedAlert(true)}
                >
                  Monsoon preparedness drive is active across Kolar and Bairagarh wards. Drainage complaints are expedited with 24-hour SLA targets.
                </Alert>
              )}

              <Alert variant="success" title="Complaint #CP-2026-0412 Resolved">
                Ward field engineer submitted photographic proof of pothole patch repair.
              </Alert>

              <Alert variant="warning" title="SLA Deadline Approaching">
                Water pipeline repair in Arera Colony has 4 hours remaining before escalation.
              </Alert>

              <Alert variant="danger" title="High Priority Road Hazard Detected">
                Multiple citizens reported deep crater on Hoshangabad Road near Habibganj underpass.
              </Alert>
            </div>

            {/* Skeletons & Spinners */}
            <Card style={{ marginBottom: '2rem' }}>
              <CardHeader>
                <CardTitle>Asynchronous Loading States</CardTitle>
                <CardDescription>Circular spinners and animated shimmer skeleton placeholders</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="cp-flex cp-items-center cp-gap-4" style={{ marginBottom: '1.5rem' }}>
                  <Spinner size="sm" />
                  <Spinner size="md" />
                  <Spinner size="lg" />
                  <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-muted)' }}>
                    Accessible SVG spinners for button clicks and background telemetry sync
                  </span>
                </div>

                <div className="cp-flex cp-items-center cp-gap-4">
                  <Skeleton variant="circle" width="48px" height="48px" />
                  <div style={{ flex: 1 }}>
                    <Skeleton variant="text" width="40%" />
                    <Skeleton variant="text" width="80%" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Modal Trigger Demo */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Modal Dialog Component</CardTitle>
                  <CardDescription>Accessible dialog with keyboard Escape support and backdrop dismissal</CardDescription>
                </div>
                <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                  Open Sample Modal
                </Button>
              </CardHeader>
              <CardContent>
                <p>
                  Click the button above to launch an accessible modal dialog demonstrating title, body,
                  footer actions, and smooth scale transitions.
                </p>
              </CardContent>
            </Card>
          </section>
        )}
      </main>

      {/* Interactive Modal Instance */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Confirm Problem Escalation"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                alert('Action confirmed in design system preview!');
                setIsModalOpen(false);
              }}
            >
              Confirm Escalation
            </Button>
          </>
        }
      >
        <p style={{ marginBottom: '1rem' }}>
          Are you sure you want to escalate this complaint to the Bhopal Municipal Commissioner's
          direct oversight queue?
        </p>
        <Alert variant="warning" title="Protocol Note">
          Escalated issues mandate on-site inspection by the zonal executive engineer within 12 hours.
        </Alert>
      </Modal>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-surface)', padding: '1.5rem 0' }}>
        <div className="cp-container cp-flex cp-items-center cp-justify-between" style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>
          <div>CivicPulse Platform – Bhopal, Madhya Pradesh, India</div>
          <div>Part 5: Complete UI Design System Established</div>
        </div>
      </footer>
    </div>
  );
}

export default DesignSystemPreview;
