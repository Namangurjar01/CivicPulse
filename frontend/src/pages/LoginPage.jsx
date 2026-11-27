/**
 * CivicPulse - Authentication Login Page.
 *
 * Professional civic-tech login interface supporting email/password
 * authentication, form validation, quick demo accounts, and role-based redirects.
 */

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Card,
  Button,
  Input,
  Badge,
  Alert,
  Icon,
} from '../components/common';

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, redirect appropriately
  React.useEffect(() => {
    if (isAuthenticated && user) {
      redirectUser(user.role);
    }
  }, [isAuthenticated, user]);

  const redirectUser = (role) => {
    const from = location.state?.from?.pathname;
    if (from) {
      navigate(from, { replace: true });
      return;
    }

    if (role === 'OFFICER') {
      navigate('/officer/dashboard', { replace: true });
    } else if (role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else {
      navigate('/citizen/dashboard', { replace: true });
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please provide a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      redirectUser(loggedInUser.role);
    } catch (err) {
      setSubmitError(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrors({});
    setSubmitError('');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '2rem 1rem',
      }}
    >
      <div style={{ maxWidth: '460px', width: '100%' }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.75rem',
              textDecoration: 'none',
              marginBottom: '1rem',
            }}
          >
            <span
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                backgroundColor: 'var(--color-navy-900)',
                color: 'white',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(15,23,42,0.25)',
              }}
            >
              <Icon name="check-circle" size={22} color="var(--color-teal-400)" />
            </span>
            <span
              style={{
                fontSize: '1.5rem',
                fontWeight: 800,
                color: 'var(--color-navy-900)',
                letterSpacing: '-0.02em',
              }}
            >
              Civic<span style={{ color: 'var(--color-teal-600)' }}>Pulse</span>
            </span>
          </Link>

          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--color-slate-900)',
              marginBottom: '0.35rem',
            }}
          >
            Sign in to your account
          </h1>
          <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
            Bhopal Municipal Grievance & Intelligence Platform
          </p>
        </div>

        {/* Login Card */}
        <Card variant="elevated" style={{ padding: '2rem' }}>
          {submitError && (
            <Alert
              variant="danger"
              title="Authentication Error"
              style={{ marginBottom: '1.5rem' }}
            >
              {submitError}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '1.25rem' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--color-slate-700)',
                  marginBottom: '0.4rem',
                }}
              >
                Email Address
              </label>
              <Input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                isInvalid={!!errors.email}
                errorMessage={errors.email}
                fullWidth
                autoComplete="email"
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.4rem',
                }}
              >
                <label
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: 'var(--color-slate-700)',
                  }}
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-teal-600)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </div>
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter account password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                isInvalid={!!errors.password}
                errorMessage={errors.password}
                fullWidth
                autoComplete="current-password"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
            >
              Sign In
            </Button>
          </form>

          {/* Quick Demo Credentials Bar */}
          <div
            style={{
              marginTop: '1.75rem',
              paddingTop: '1.5rem',
              borderTop: '1px solid var(--color-slate-100)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.75rem',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--color-slate-400)',
                  letterSpacing: '0.05em',
                }}
              >
                Fast Demo Login:
              </span>
              <Badge variant="primary" size="sm">
                RBAC Active
              </Badge>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => handleQuickFill('citizen@civicpulse.in', 'CitizenPassword@123')}
                style={{
                  padding: '0.5rem 0.25rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--color-teal-700)',
                  backgroundColor: 'var(--color-teal-50)',
                  border: '1px solid var(--color-teal-200)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                Citizen
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('officer@civicpulse.in', 'OfficerPassword@123')}
                style={{
                  padding: '0.5rem 0.25rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--color-navy-700)',
                  backgroundColor: 'var(--color-navy-50)',
                  border: '1px solid var(--color-navy-200)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                Officer
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('admin@civicpulse.in', 'AdminPassword@123')}
                style={{
                  padding: '0.5rem 0.25rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--color-slate-700)',
                  backgroundColor: 'var(--color-slate-100)',
                  border: '1px solid var(--color-slate-300)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                Admin
              </button>
            </div>
          </div>
        </Card>

        {/* Footer Navigation */}
        <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
          <p style={{ color: 'var(--color-slate-600)', fontSize: '0.9rem' }}>
            New to CivicPulse?{' '}
            <Link
              to="/register"
              style={{
                color: 'var(--color-teal-600)',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Create an account
            </Link>
          </p>
          <div style={{ marginTop: '0.75rem' }}>
            <Link
              to="/"
              style={{
                color: 'var(--color-slate-500)',
                fontSize: '0.85rem',
                textDecoration: 'none',
              }}
            >
              ← Back to CivicPulse Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
