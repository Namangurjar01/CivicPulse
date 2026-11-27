/**
 * CivicPulse - User Registration Page.
 *
 * Provides a structured, accessible registration interface for citizens
 * and municipal field officers. Strictly enforces security rule preventing
 * direct self-registration as ADMIN.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Alert,
  Icon,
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

const DEPARTMENTS = [
  { value: 'Public Works (Roads & Infrastructure)', label: 'Public Works (Roads & Infrastructure)' },
  { value: 'Sanitation & Solid Waste Management', label: 'Sanitation & Solid Waste Management' },
  { value: 'Electrical & Streetlights', label: 'Electrical & Streetlights' },
  { value: 'Water Works & Supply', label: 'Water Works & Supply' },
  { value: 'Drainage & Sewerage Systems', label: 'Drainage & Sewerage Systems' },
];

export function RegisterPage() {
  const { register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    role: 'CITIZEN',
    wardNumber: '45',
    department: 'Public Works (Roads & Infrastructure)',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already logged in, redirect
  React.useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'OFFICER') navigate('/officer/dashboard', { replace: true });
      else if (user.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else navigate('/citizen/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errs.fullName = 'Full legal or citizen name is required (min 2 chars).';
    }

    if (!formData.email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errs.email = 'Please provide a valid email address.';
    }

    if (!formData.password) {
      errs.password = 'Password is required.';
    } else if (formData.password.length < 8) {
      errs.password = 'Password must be at least 8 characters long.';
    }

    if (formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    // Role security check
    if (formData.role === 'ADMIN') {
      errs.role = 'Direct registration as ADMIN is prohibited by security policy.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        full_name: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: formData.role,
        phone_number: formData.phoneNumber.trim() || null,
        ward_number: formData.wardNumber ? parseInt(formData.wardNumber, 10) : null,
        department: formData.role === 'OFFICER' ? formData.department : null,
      };

      const newUser = await register(payload);
      if (newUser.role === 'OFFICER') {
        navigate('/officer/dashboard', { replace: true });
      } else {
        navigate('/citizen/dashboard', { replace: true });
      }
    } catch (err) {
      setSubmitError(err.message || 'Registration failed. Please check your inputs.');
    } finally {
      setIsSubmitting(false);
    }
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
        padding: '2.5rem 1rem',
      }}
    >
      <div style={{ maxWidth: '520px', width: '100%' }}>
        {/* Header */}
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
            Create your account
          </h1>
          <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
            Join Bhopal residents and municipal officers in solving civic issues
          </p>
        </div>

        {/* Registration Card */}
        <Card variant="elevated" style={{ padding: '2rem' }}>
          {submitError && (
            <Alert
              variant="danger"
              title="Registration Error"
              style={{ marginBottom: '1.5rem' }}
            >
              {submitError}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            {/* Role Selection */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--color-slate-700)',
                  marginBottom: '0.5rem',
                }}
              >
                I am registering as:
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div
                  onClick={() => handleChange('role', 'CITIZEN')}
                  style={{
                    border: `2px solid ${
                      formData.role === 'CITIZEN'
                        ? 'var(--color-teal-500)'
                        : 'var(--color-slate-200)'
                    }`,
                    backgroundColor:
                      formData.role === 'CITIZEN'
                        ? 'var(--color-teal-50)'
                        : 'white',
                    borderRadius: '8px',
                    padding: '0.75rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-slate-900)' }}>
                    Bhopal Resident
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                    Citizen Grievance Redressal
                  </div>
                </div>

                <div
                  onClick={() => handleChange('role', 'OFFICER')}
                  style={{
                    border: `2px solid ${
                      formData.role === 'OFFICER'
                        ? 'var(--color-teal-500)'
                        : 'var(--color-slate-200)'
                    }`,
                    backgroundColor:
                      formData.role === 'OFFICER'
                        ? 'var(--color-teal-50)'
                        : 'white',
                    borderRadius: '8px',
                    padding: '0.75rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-slate-900)' }}>
                    Field Engineer
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                    Municipal Officer Queue
                  </div>
                </div>
              </div>

              {/* Security notice for Admin role */}
              <div
                style={{
                  marginTop: '0.5rem',
                  fontSize: '0.75rem',
                  color: 'var(--color-slate-400)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <span>🛡️</span>
                <span>
                  Admin roles cannot be self-registered; designated by BMC administration.
                </span>
              </div>
            </div>

            {/* Full Name */}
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
                Full Name *
              </label>
              <Input
                placeholder="e.g. Ramesh Kumar"
                value={formData.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                isInvalid={!!errors.fullName}
                errorMessage={errors.fullName}
                fullWidth
              />
            </div>

            {/* Email Address */}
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
                Email Address *
              </label>
              <Input
                type="email"
                placeholder="name@example.com"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                isInvalid={!!errors.email}
                errorMessage={errors.email}
                fullWidth
              />
            </div>

            {/* Phone Number */}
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
                Mobile Contact (Optional)
              </label>
              <Input
                type="tel"
                placeholder="+91 98260 00000"
                value={formData.phoneNumber}
                onChange={(e) => handleChange('phoneNumber', e.target.value)}
                fullWidth
              />
            </div>

            {/* Ward Selection */}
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
                {formData.role === 'OFFICER' ? 'Assigned Field Ward' : 'Your Residential Ward (Bhopal)'}
              </label>
              <Select
                value={formData.wardNumber}
                onChange={(e) => handleChange('wardNumber', e.target.value)}
                options={BHOPAL_WARDS}
                fullWidth
              />
            </div>

            {/* Officer Department (if Officer) */}
            {formData.role === 'OFFICER' && (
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
                  Municipal Department
                </label>
                <Select
                  value={formData.department}
                  onChange={(e) => handleChange('department', e.target.value)}
                  options={DEPARTMENTS}
                  fullWidth
                />
              </div>
            )}

            {/* Password */}
            <div style={{ marginBottom: '1.25rem' }}>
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
                  Password (min 8 characters) *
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
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a strong password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                isInvalid={!!errors.password}
                errorMessage={errors.password}
                fullWidth
              />
            </div>

            {/* Confirm Password */}
            <div style={{ marginBottom: '1.75rem' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--color-slate-700)',
                  marginBottom: '0.4rem',
                }}
              >
                Confirm Password *
              </label>
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                isInvalid={!!errors.confirmPassword}
                errorMessage={errors.confirmPassword}
                fullWidth
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
            >
              Complete Registration
            </Button>
          </form>
        </Card>

        {/* Footer Navigation */}
        <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
          <p style={{ color: 'var(--color-slate-600)', fontSize: '0.9rem' }}>
            Already registered?{' '}
            <Link
              to="/login"
              style={{
                color: 'var(--color-teal-600)',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Sign in here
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

export default RegisterPage;
