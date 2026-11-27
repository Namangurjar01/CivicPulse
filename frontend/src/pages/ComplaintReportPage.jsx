/**
 * CivicPulse - Complaint Reporting Page.
 *
 * Professional, accessible grievance reporting form for citizens:
 * - Title, Category, Detailed Description
 * - Location Address, Latitude & Longitude with GPS capture & Bhopal presets
 * - Optional Photo Evidence upload with live preview, change, and remove
 * - Real-time validation (file type, size <= 5MB, string bounds)
 * - Submission to FastAPI backend with reference ID display
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { complaintService } from '../services/complaintService';
import { predictionService } from '../services/predictionService';
import LocationPickerMap from '../components/maps/LocationPickerMap';
import {
  Card,
  Button,
  Input,
  Textarea,
  Select,
  Badge,
  Alert,
  Icon,
} from '../components/common';

const CATEGORIES = [
  { value: 'Pothole', label: 'Pothole & Damaged Road' },
  { value: 'Garbage', label: 'Garbage & Solid Waste' },
  { value: 'Broken Streetlight', label: 'Broken Streetlight / Electrical' },
  { value: 'Water Leakage', label: 'Water Pipeline Leakage' },
  { value: 'Drainage', label: 'Drainage & Sewage Overflow' },
  { value: 'Other', label: 'Other Civic Grievance' },
];

const BHOPAL_PRESETS = [
  { label: 'Select Bhopal Area Preset...', lat: '', lng: '', address: '' },
  {
    label: 'MP Nagar Zone 2 (Zone 2, Bhopal)',
    lat: '23.2311',
    lng: '77.4338',
    address: 'MP Nagar Zone 2, Near Sargam Cinema, Bhopal',
    ward: 45,
  },
  {
    label: 'Arera Colony (E-3, Bhopal)',
    lat: '23.2156',
    lng: '77.4358',
    address: 'E-3 Arera Colony, Near Rajiv Gandhi Square, Bhopal',
    ward: 23,
  },
  {
    label: 'TT Nagar (New Market, Bhopal)',
    lat: '23.2355',
    lng: '77.4012',
    address: 'Link Road 1, Near Apex Bank, TT Nagar, Bhopal',
    ward: 12,
  },
  {
    label: 'Kolar Road (Sarvdharm Colony, Bhopal)',
    lat: '23.1872',
    lng: '77.4194',
    address: 'Kolar Road, Near Sarvdharm Colony, Bhopal',
    ward: 31,
  },
  {
    label: 'Old Bhopal (Royal Market, Bhopal)',
    lat: '23.2642',
    lng: '77.3995',
    address: 'Royal Market, Near Taj-ul-Masajid, Bhopal',
    ward: 7,
  },
];

const BHOPAL_WARDS = [
  { value: '12', label: 'Ward 12 - TT Nagar / New Market' },
  { value: '23', label: 'Ward 23 - Arera Colony / Habibganj' },
  { value: '45', label: 'Ward 45 - MP Nagar Zone 1 & 2' },
  { value: '31', label: 'Ward 31 - Kolar Road / Sarvdharm' },
  { value: '54', label: 'Ward 54 - Shahpura / Gulmohar' },
  { value: '7', label: 'Ward 7 - Old City / Royal Market' },
  { value: '62', label: 'Ward 62 - BHEL / Govindpura' },
  { value: '1', label: 'Ward 1 - Bairagarh / Sant Hirdaram Nagar' },
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

export function ComplaintReportPage() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    category: 'Pothole',
    description: '',
    location: '',
    latitude: '23.2355',
    longitude: '77.4012',
    wardNumber: String(user?.ward_number || '23'),
  });

  // Image State
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Status & Validation State
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedComplaint, setSubmittedComplaint] = useState(null);

  // Duplicate Detection State (Part 14)
  const [duplicateWarning, setDuplicateWarning] = useState({
    isOpen: false,
    dismissed: false,
    candidates: [],
    highestSimilarity: 0,
  });
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  // Quick Preset Selection
  const handlePresetSelect = (e) => {
    const selected = BHOPAL_PRESETS.find((p) => p.label === e.target.value);
    if (selected && selected.lat) {
      setFormData((prev) => ({
        ...prev,
        latitude: selected.lat,
        longitude: selected.lng,
        location: selected.address,
        wardNumber: selected.ward ? String(selected.ward) : prev.wardNumber,
      }));
    }
  };

  // Browser Geolocation Capture
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((prev) => ({
          ...prev,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        }));
      },
      (err) => {
        alert(`Could not retrieve GPS coordinates: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Handle Photo Selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate extension
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      setErrors((prev) => ({
        ...prev,
        image: `Invalid image format (${ext}). Supported: JPG, JPEG, PNG, WEBP.`,
      }));
      return;
    }

    // Validate size (max 5 MB)
    if (file.size > MAX_FILE_SIZE) {
      setErrors((prev) => ({
        ...prev,
        image: `File size exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
      }));
      return;
    }

    setErrors((prev) => ({ ...prev, image: null }));
    setImageFile(file);

    // Create live object URL for preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setImageFile(null);
    setImagePreview(null);
    setErrors((prev) => ({ ...prev, image: null }));
  };

  const validate = () => {
    const errs = {};
    if (!formData.title.trim() || formData.title.trim().length < 5) {
      errs.title = 'Title must be at least 5 characters long.';
    } else if (formData.title.length > 150) {
      errs.title = 'Title cannot exceed 150 characters.';
    }

    if (!formData.description.trim() || formData.description.trim().length < 10) {
      errs.description = 'Detailed description must be at least 10 characters long.';
    }

    if (!formData.location.trim() || formData.location.trim().length < 3) {
      errs.location = 'Please provide a valid street address or landmark in Bhopal.';
    }

    const lat = parseFloat(formData.latitude);
    const lng = parseFloat(formData.longitude);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      errs.latitude = 'Valid latitude (-90 to +90) is required.';
    }
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errs.longitude = 'Valid longitude (-180 to +180) is required.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const executeSubmission = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const data = new FormData();
      data.append('title', formData.title.trim());
      data.append('category', formData.category);
      data.append('description', formData.description.trim());
      data.append('location', formData.location.trim());
      data.append('latitude', formData.latitude);
      data.append('longitude', formData.longitude);
      if (formData.wardNumber) {
        data.append('ward_number', formData.wardNumber);
      }
      if (imageFile) {
        data.append('image', imageFile);
      }

      const response = await complaintService.submitComplaint(data, token);
      setSubmittedComplaint(response);
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    // If duplicate check was already reviewed and citizen confirmed proceeding
    if (duplicateWarning.dismissed) {
      await executeSubmission();
      return;
    }

    // Proactively scan for duplicates within 500m
    setIsCheckingDuplicates(true);
    try {
      const dupCheck = await complaintService.checkDuplicates(
        {
          title: formData.title.trim(),
          description: formData.description.trim(),
          category: formData.category,
          latitude: parseFloat(formData.latitude),
          longitude: parseFloat(formData.longitude),
          radius_meters: 500,
        },
        token
      );

      if (dupCheck.candidates && dupCheck.candidates.length > 0 && (dupCheck.has_duplicates || dupCheck.highest_similarity >= 40)) {
        setDuplicateWarning({
          isOpen: true,
          dismissed: false,
          candidates: dupCheck.candidates,
          highestSimilarity: dupCheck.highest_similarity,
        });
        setIsCheckingDuplicates(false);
        return;
      }
    } catch (err) {
      console.warn('Duplicate check could not complete:', err);
    } finally {
      setIsCheckingDuplicates(false);
    }

    // No duplicates detected, proceed immediately
    await executeSubmission();
  };

  const handleProceedAnyway = async () => {
    setDuplicateWarning((prev) => ({ ...prev, isOpen: false, dismissed: true }));
    await executeSubmission();
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-subtle, #f8fafc)',
        padding: '2rem 1rem',
      }}
    >
      <div style={{ maxWidth: '780px', margin: '0 auto' }}>
        {/* Back Link */}
        <div style={{ marginBottom: '1.25rem' }}>
          <Link
            to="/citizen/dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: 'var(--color-slate-600)',
              fontSize: '0.9rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <span>← Back to Citizen Dashboard</span>
          </Link>
        </div>

        {/* Header Banner */}
        <div style={{ marginBottom: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
            <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-slate-900)' }}>
              Report a Civic Grievance
            </h1>
            <Badge variant="primary" size="sm">
              PostGIS WGS84
            </Badge>
          </div>
          <p style={{ color: 'var(--color-slate-600)', fontSize: '0.95rem' }}>
            File civic problems for automated dispatch to Bhopal Municipal Corporation ward engineers.
          </p>
        </div>

        {/* Success Confirmation Card */}
        {submittedComplaint ? (
          <Card
            variant="elevated"
            style={{
              padding: '2.5rem 2rem',
              textAlign: 'center',
              backgroundColor: '#ffffff',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-success-50, #f0fdf4)',
                color: 'var(--color-success-600, #16a34a)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2rem',
                marginBottom: '1.25rem',
              }}
            >
              ✓
            </div>

            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-slate-900)', marginBottom: '0.5rem' }}>
              Complaint Successfully Registered!
            </h2>

            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 1.5rem auto' }}>
              Your issue has been logged into the municipal spatial database with status{' '}
              <Badge variant="warning" size="sm">
                PENDING
              </Badge>
              . Field engineers for Ward {submittedComplaint.complaint.ward_number || 23} have been assigned.
            </p>

            <div
              style={{
                backgroundColor: 'var(--color-slate-50)',
                border: '1px solid var(--color-slate-200)',
                borderRadius: '8px',
                padding: '1.25rem',
                maxWidth: '440px',
                margin: '0 auto 2rem auto',
                textAlign: 'left',
              }}
            >
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-slate-500)', fontWeight: 700 }}>
                Unique Complaint Reference ID:
              </div>
              <div
                style={{
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--color-navy-700)',
                  fontFamily: 'monospace',
                  letterSpacing: '0.05em',
                  marginTop: '0.2rem',
                }}
              >
                {submittedComplaint.reference_id}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)', marginTop: '0.5rem' }}>
                <strong>Issue:</strong> {submittedComplaint.complaint.title}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)', marginTop: '0.25rem' }}>
                <strong>Category:</strong> {submittedComplaint.complaint.category}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)' }}>Assigned Priority:</strong>
                <Badge
                  variant={
                    submittedComplaint.complaint.priority === 'CRITICAL'
                      ? 'danger'
                      : submittedComplaint.complaint.priority === 'HIGH'
                      ? 'warning'
                      : submittedComplaint.complaint.priority === 'MEDIUM'
                      ? 'primary'
                      : 'neutral'
                  }
                  size="sm"
                >
                  {submittedComplaint.complaint.priority || 'LOW'}
                </Badge>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', marginLeft: '0.25rem' }}>
                  (Urgency Score: {submittedComplaint.complaint.urgency_score || 25}/100)
                </span>
              </div>
              {submittedComplaint.complaint.duplicate_status === 'SUSPECTED' && (
                <div style={{ fontSize: '0.8rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '0.4rem 0.6rem', borderRadius: '4px', marginTop: '0.5rem' }}>
                  ℹ️ Cross-referenced as potential duplicate; municipal engineers will review on site.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate(`/citizen/complaints/${submittedComplaint.reference_id}`)}
              >
                View Complaint Details
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => navigate('/citizen/dashboard')}
              >
                Return to Dashboard
              </Button>
            </div>
          </Card>
        ) : (
          /* Complaint Form Card */
          <Card variant="elevated" style={{ padding: '2rem' }}>
            {submitError && (
              <Alert variant="danger" title="Submission Error" style={{ marginBottom: '1.5rem' }}>
                {submitError}
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              {/* 1. Category Selector */}
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--color-slate-800)',
                      margin: 0,
                    }}
                  >
                    Issue Category *
                  </label>
                  {(formData.title.trim().length > 3 || formData.description.trim().length > 3) && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await predictionService.predictCategory(
                            formData.title || 'Civic Problem',
                            formData.description || formData.title,
                            token
                          );
                          if (res && res.predicted_category) {
                            handleFieldChange('category', res.predicted_category);
                          }
                        } catch (err) {
                          // Silent fallback
                        }
                      }}
                      style={{
                        background: 'rgba(13, 148, 136, 0.1)',
                        color: 'var(--color-teal-700)',
                        border: '1px solid rgba(13, 148, 136, 0.3)',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.5rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <span>🤖 AI Auto-Detect Category</span>
                    </button>
                  )}
                </div>
                <Select
                  value={formData.category}
                  onChange={(e) => handleFieldChange('category', e.target.value)}
                  options={CATEGORIES}
                  fullWidth
                />
              </div>

              {/* 2. Complaint Title */}
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <label
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--color-slate-800)',
                    }}
                  >
                    Complaint Summary / Title *
                  </label>
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-400)' }}>
                    {formData.title.length}/150
                  </span>
                </div>
                <Input
                  placeholder="e.g. Broken water pipeline flooding street near TT Nagar Market"
                  value={formData.title}
                  onChange={(e) => handleFieldChange('title', e.target.value)}
                  isInvalid={!!errors.title}
                  errorMessage={errors.title}
                  fullWidth
                />
              </div>

              {/* 3. Detailed Description */}
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <label
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--color-slate-800)',
                    }}
                  >
                    Detailed Problem Description *
                  </label>
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-400)' }}>
                    {formData.description.length}/2000
                  </span>
                </div>
                <Textarea
                  placeholder="Provide complete details: duration of issue, severity, immediate hazards, nearby landmarks..."
                  value={formData.description}
                  onChange={(e) => handleFieldChange('description', e.target.value)}
                  rows={4}
                  isInvalid={!!errors.description}
                  errorMessage={errors.description}
                  fullWidth
                />
              </div>

              {/* 4. Location Details & Coordinates */}
              <div
                style={{
                  backgroundColor: 'var(--color-slate-50, #f8fafc)',
                  border: '1px solid var(--color-slate-200)',
                  borderRadius: '8px',
                  padding: '1.25rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                    📍 Geographic Location & Coordinates
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDetectGPS}
                    iconLeft={<Icon name="radar" size={14} />}
                  >
                    Detect My GPS
                  </Button>
                </div>

                {/* Preset Area Dropdown */}
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-600)', display: 'block', marginBottom: '0.25rem' }}>
                    Quick Bhopal Landmark Preset (Optional):
                  </label>
                  <select
                    onChange={handlePresetSelect}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      border: '1px solid var(--color-slate-300)',
                      fontSize: '0.85rem',
                      backgroundColor: '#ffffff',
                    }}
                  >
                    {BHOPAL_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Street Address */}
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-700)', display: 'block', marginBottom: '0.3rem' }}>
                    Street Address / Specific Landmark *
                  </label>
                  <Input
                    placeholder="e.g. Near Apex Bank, Link Road 1, TT Nagar"
                    value={formData.location}
                    onChange={(e) => handleFieldChange('location', e.target.value)}
                    isInvalid={!!errors.location}
                    errorMessage={errors.location}
                    fullWidth
                  />
                </div>

                {/* Interactive Leaflet Location Picker Map */}
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-700)', display: 'block', marginBottom: '0.4rem' }}>
                    Select Exact Location on Bhopal Map (Click or Drag Pin):
                  </label>
                  <LocationPickerMap
                    latitude={formData.latitude}
                    longitude={formData.longitude}
                    onChange={({ latitude, longitude }) => {
                      setFormData((prev) => ({ ...prev, latitude, longitude }));
                      if (errors.latitude || errors.longitude) {
                        setErrors((prev) => ({ ...prev, latitude: null, longitude: null }));
                      }
                    }}
                    height="280px"
                  />
                </div>

                {/* Lat / Long / Ward Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-600)', display: 'block', marginBottom: '0.25rem' }}>
                      Latitude (WGS84) *
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.latitude}
                      onChange={(e) => handleFieldChange('latitude', e.target.value)}
                      isInvalid={!!errors.latitude}
                      fullWidth
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-600)', display: 'block', marginBottom: '0.25rem' }}>
                      Longitude (WGS84) *
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.longitude}
                      onChange={(e) => handleFieldChange('longitude', e.target.value)}
                      isInvalid={!!errors.longitude}
                      fullWidth
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-600)', display: 'block', marginBottom: '0.25rem' }}>
                      Bhopal Ward
                    </label>
                    <Select
                      value={formData.wardNumber}
                      onChange={(e) => handleFieldChange('wardNumber', e.target.value)}
                      options={BHOPAL_WARDS}
                      fullWidth
                    />
                  </div>
                </div>
              </div>

              {/* 5. Photo Evidence Upload */}
              <div style={{ marginBottom: '1.75rem' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: 'var(--color-slate-800)',
                    marginBottom: '0.4rem',
                  }}
                >
                  Photo Evidence (Optional, max 5 MB)
                </label>

                {imagePreview ? (
                  <div
                    style={{
                      border: '1px solid var(--color-slate-200)',
                      borderRadius: '8px',
                      padding: '1rem',
                      backgroundColor: 'var(--color-slate-50)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                      <img
                        src={imagePreview}
                        alt="Evidence preview"
                        style={{
                          width: '120px',
                          height: '90px',
                          objectFit: 'cover',
                          borderRadius: '6px',
                          border: '1px solid var(--color-slate-300)',
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-slate-900)' }}>
                          {imageFile?.name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.2rem' }}>
                          Size: {(imageFile.size / 1024).toFixed(1)} KB · Ready for upload
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleRemovePhoto}
                          >
                            Remove Photo
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <input
                      type="file"
                      id="evidence-file-input"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                    <label
                      htmlFor="evidence-file-input"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '2px dashed var(--color-slate-300)',
                        borderRadius: '8px',
                        padding: '1.75rem',
                        cursor: 'pointer',
                        backgroundColor: '#ffffff',
                        transition: 'border-color 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📷</span>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-teal-700)' }}>
                        Click to upload photo evidence
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
                        Supports JPG, PNG, WEBP up to 5 MB
                      </span>
                    </label>
                  </div>
                )}

                {errors.image && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-danger-600)', marginTop: '0.4rem' }}>
                    {errors.image}
                  </div>
                )}
              </div>

              {/* Duplicate Warning Alert Modal / Card */}
              {duplicateWarning.isOpen && (
                <div
                  style={{
                    backgroundColor: '#fffbeb',
                    border: '1.5px solid #f59e0b',
                    borderRadius: '8px',
                    padding: '1.25rem',
                    marginBottom: '1.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '1.3rem' }}>⚠️</span>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#92400e', margin: 0 }}>
                      Potential Duplicate or Similar Grievances Detected Nearby
                    </h3>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: '#78350f', marginBottom: '1rem', lineHeight: 1.5 }}>
                    We detected <strong>{duplicateWarning.candidates.length}</strong> active grievance(s) in the same category within 500 meters of this location. If this is the exact same issue, municipal authorities are already processing it.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    {duplicateWarning.candidates.slice(0, 3).map((cand) => (
                      <div
                        key={cand.complaint_id}
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #fde68a',
                          borderRadius: '6px',
                          padding: '0.75rem 1rem',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.85rem', color: 'var(--color-navy-700)' }}>
                              {cand.complaint_id}
                            </span>
                            <Badge variant={cand.status === 'RESOLVED' ? 'success' : 'warning'} size="sm">
                              {cand.status}
                            </Badge>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: cand.similarity_score >= 65 ? '#dc2626' : '#d97706' }}>
                              {cand.similarity_score}% match
                            </span>
                          </div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--color-slate-800)' }}>
                            {cand.title}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>
                            📍 {cand.location} • 📏 {cand.distance_meters}m away
                          </div>
                        </div>

                        <Link
                          to={`/citizen/complaints/${cand.complaint_id}`}
                          target="_blank"
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--color-teal-700)',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          Inspect ↗
                        </Link>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleProceedAnyway}
                      isLoading={isSubmitting}
                      style={{ backgroundColor: '#d97706', borderColor: '#d97706' }}
                    >
                      My Issue is Different — Proceed to Submit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDuplicateWarning((prev) => ({ ...prev, isOpen: false }))}
                    >
                      Review Form
                    </Button>
                  </div>
                </div>
              )}

              {/* Submit CTA */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={isSubmitting || isCheckingDuplicates}
                iconRight={<Icon name="arrow-right" size={16} />}
              >
                {isCheckingDuplicates ? 'Scanning Area for Similar Issues...' : 'Submit Complaint to Municipal Authorities'}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}

export default ComplaintReportPage;
