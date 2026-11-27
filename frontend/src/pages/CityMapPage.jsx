/**
 * CivicPulse - Public Citywide Interactive Map Page.
 *
 * Full-screen spatial explorer of civic issues across Bhopal:
 * 1. PostGIS-backed interactive OpenStreetMap with cluster groups.
 * 2. Status-colored pins with instant issue details popup.
 * 3. Filters by problem category and lifecycle status.
 * 4. Transparent public portal for citizen engagement and municipal accountability.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import CityMap from '../components/maps/CityMap';
import { Button, Card, Badge, Icon } from '../components/common';

export function CityMapPage() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const handleSelectComplaint = (complaintId) => {
    if (user?.role === 'ADMIN') {
      navigate('/admin/dashboard');
    } else if (user?.role === 'OFFICER') {
      navigate('/officer/dashboard');
    } else if (user) {
      navigate(`/citizen/complaints/${complaintId}`);
    } else {
      navigate('/login');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-bg-subtle)' }}>
      <Navbar />

      <main style={{ flex: 1, padding: '1.5rem', maxWidth: '1400px', width: '100%', margin: '0 auto' }}>
        {/* Page Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <Badge variant="primary" size="sm">
                Live PostGIS Spatial Intelligence
              </Badge>
              <span style={{ fontSize: '0.82rem', color: 'var(--color-slate-500)' }}>
                Bhopal, Madhya Pradesh (SRID 4326)
              </span>
            </div>
            <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
              Bhopal Citywide Grievance Map
            </h1>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.92rem', margin: '0.25rem 0 0 0' }}>
              Explore real-time civic issues reported across Bhopal's municipal wards. Click any cluster or pin to inspect details.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate('/citizen/report')}
              iconLeft={<Icon name="map-pin" size={16} />}
            >
              Report Issue at Location
            </Button>
          </div>
        </div>

        {/* Map Container */}
        <Card variant="bordered" style={{ padding: '0.75rem', backgroundColor: '#ffffff' }}>
          <CityMap
            token={token || 'anonymous'}
            onSelectComplaint={handleSelectComplaint}
            height="680px"
            showFilters={true}
          />
        </Card>
      </main>
    </div>
  );
}

export default CityMapPage;
