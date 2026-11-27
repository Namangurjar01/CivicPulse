/**
 * CivicPulse - Protected Route Guard with RBAC.
 *
 * Verifies authentication and role eligibility before rendering protected views.
 */

import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner, Card, Button, Badge, Alert } from '../common';

export function ProtectedRoute({ allowedRoles = null, children }) {
  const { isAuthenticated, isLoading, user, hasRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // 1. Show accessible spinner while checking JWT token against /api/v1/auth/me
  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
        }}
      >
        <Spinner size="lg" color="primary" />
        <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
          Verifying security credentials...
        </p>
      </div>
    );
  }

  // 2. Redirect unauthenticated users to Login, remembering the target URL
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Check Role-Based Access Control
  if (allowedRoles && !hasRole(allowedRoles)) {
    const userDashboardPath =
      user.role === 'OFFICER'
        ? '/officer/dashboard'
        : user.role === 'ADMIN'
        ? '/admin/dashboard'
        : '/citizen/dashboard';

    return (
      <div
        style={{
          minHeight: '80vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 1rem',
          backgroundColor: 'var(--color-bg-subtle)',
        }}
      >
        <Card
          variant="elevated"
          style={{
            maxWidth: '540px',
            width: '100%',
            textAlign: 'center',
            padding: '2.5rem 2rem',
          }}
        >
          <div style={{ marginBottom: '1.25rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-danger-50)',
                color: 'var(--color-danger-600)',
                fontSize: '2rem',
              }}
            >
              🔒
            </span>
          </div>

          <h2
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--color-slate-900)',
              marginBottom: '0.75rem',
            }}
          >
            Access Restricted
          </h2>

          <p
            style={{
              color: 'var(--color-slate-600)',
              fontSize: '0.95rem',
              lineHeight: 1.6,
              marginBottom: '1.5rem',
            }}
          >
            Your account role is{' '}
            <Badge variant="neutral" size="md">
              {user.role}
            </Badge>
            . This portal section requires one of the following permissions:{' '}
            {allowedRoles.map((r) => (
              <Badge
                key={r}
                variant="primary"
                size="sm"
                style={{ marginLeft: '0.25rem' }}
              >
                {r}
              </Badge>
            ))}
            .
          </p>

          <Alert
            variant="warning"
            title="RBAC Policy Enforcement"
            style={{ marginBottom: '1.5rem', textAlign: 'left' }}
          >
            CivicPulse enforces strict role segregation. Citizens cannot inspect municipal officer queues, and field officers cannot alter administrative security governance.
          </Alert>

          <div
            style={{
              display: 'flex',
              gap: '1rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(userDashboardPath)}
            >
              Go to Your Assigned Portal ({user.role})
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => navigate('/')}
            >
              Return Home
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // 4. Authorized
  return children;
}

export default ProtectedRoute;
