/**
 * CivicPulse - Root Application Component.
 *
 * Configures the Client-Side Router, Authentication Provider,
 * Public Landing & Auth Pages, and Role-Protected Dashboards.
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CitizenDashboard from './pages/CitizenDashboard';
import ComplaintReportPage from './pages/ComplaintReportPage';
import ComplaintDetailPage from './pages/ComplaintDetailPage';
import OfficerDashboard from './pages/OfficerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AdminAnalyticsPage from './pages/AdminAnalyticsPage';
import CityMapPage from './pages/CityMapPage';
import DesignSystemPreview from './pages/DesignSystemPreview';
import { Button } from './components/common';

function DesignSystemWrapper() {
  const navigate = useNavigate();
  return (
    <div>
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          background: 'var(--color-navy-900, #0f172a)',
          color: 'white',
          padding: '0.75rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontWeight: 700, fontSize: '0.9rem', letterSpacing: '0.05em' }}>
            CIVICPULSE
          </span>
          <span
            style={{
              fontSize: '0.75rem',
              background: 'rgba(255,255,255,0.15)',
              padding: '0.2rem 0.5rem',
              borderRadius: '4px',
            }}
          >
            Part 5 Component Design System
          </span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate('/')}
          style={{
            borderColor: 'rgba(255,255,255,0.3)',
            color: 'white',
          }}
        >
          ← Back to Main Portal
        </Button>
      </div>
      <DesignSystemPreview />
    </div>
  );
}

function LandingWrapper() {
  const navigate = useNavigate();
  return <LandingPage onToggleDesignSystem={() => navigate('/design-system')} />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingWrapper />} />
          <Route path="/map" element={<CityMapPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/design-system" element={<DesignSystemWrapper />} />

          {/* Citizen Protected Portal */}
          <Route
            path="/citizen/dashboard"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN']}>
                <CitizenDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/report"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN']}>
                <ComplaintReportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/complaints/:complaintRef"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN']}>
                <ComplaintDetailPage />
              </ProtectedRoute>
            }
          />

          {/* Officer Protected Operations Console */}
          <Route
            path="/officer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['OFFICER', 'ADMIN']}>
                <OfficerDashboard />
              </ProtectedRoute>
            }
          />

          {/* Municipal Administrator Protected Console */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminAnalyticsPage />
              </ProtectedRoute>
            }
          />

          {/* Fallback to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
