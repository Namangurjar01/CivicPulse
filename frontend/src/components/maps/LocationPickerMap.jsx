/**
 * CivicPulse - Citizen Location Picker Map.
 *
 * Interactive Leaflet + OpenStreetMap component for citizens to:
 * 1. Pinpoint grievance location by clicking anywhere on the Bhopal map.
 * 2. Drag the marker pin to adjust coordinates manually.
 * 3. Use one-click GPS geolocation with browser permission.
 * 4. Automatically update latitude and longitude in the citizen reporting form.
 */

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button, Icon } from '../common';

const BHOPAL_CENTER = [23.2599, 77.4126];

// Custom SVG Pin Icon for Location Picker
const createPickerPinIcon = () =>
  L.divIcon({
    className: 'cp-map-picker-pin',
    html: `
      <div style="
        position: relative;
        width: 36px;
        height: 36px;
        transform: translate(-50%, -100%);
        cursor: grab;
      ">
        <svg viewBox="0 0 24 24" width="36" height="36" fill="#0d9488" stroke="#ffffff" stroke-width="1.5" style="filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3));">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" fill="#ffffff" stroke="#0d9488" stroke-width="1.5" />
        </svg>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

export function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  height = '320px',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const currentLat = parseFloat(latitude) || BHOPAL_CENTER[0];
  const currentLng = parseFloat(longitude) || BHOPAL_CENTER[1];

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return; // already initialized

    const map = L.map(mapContainerRef.current, {
      center: [currentLat, currentLng],
      zoom: 14,
      scrollWheelZoom: true,
    });

    // OpenStreetMap Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Initial Draggable Marker
    const marker = L.marker([currentLat, currentLng], {
      icon: createPickerPinIcon(),
      draggable: true,
    }).addTo(map);

    // Handle marker dragend
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      if (onChange) {
        onChange({
          latitude: pos.lat.toFixed(6),
          longitude: pos.lng.toFixed(6),
        });
      }
    });

    // Handle map click
    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      if (onChange) {
        onChange({
          latitude: lat.toFixed(6),
          longitude: lng.toFixed(6),
        });
      }
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update marker & map center when props change from preset or manual inputs
  useEffect(() => {
    if (!mapInstanceRef.current || !markerRef.current) return;
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!isNaN(lat) && !isNaN(lng)) {
      const currentPos = markerRef.current.getLatLng();
      if (Math.abs(currentPos.lat - lat) > 0.0001 || Math.abs(currentPos.lng - lng) > 0.0001) {
        markerRef.current.setLatLng([lat, lng]);
        mapInstanceRef.current.panTo([lat, lng]);
      }
    }
  }, [latitude, longitude]);

  // Handle GPS detection
  const handleDetectGPS = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);

        if (markerRef.current && mapInstanceRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 16);
        }

        if (onChange) {
          onChange({ latitude: lat, longitude: lng });
        }
      },
      (err) => {
        setIsLocating(false);
        setGpsError(`Could not retrieve location: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleResetBhopal = () => {
    if (mapInstanceRef.current && markerRef.current) {
      markerRef.current.setLatLng(BHOPAL_CENTER);
      mapInstanceRef.current.setView(BHOPAL_CENTER, 13);
      if (onChange) {
        onChange({
          latitude: BHOPAL_CENTER[0].toFixed(6),
          longitude: BHOPAL_CENTER[1].toFixed(6),
        });
      }
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--color-slate-300)' }}>
      {/* Map Action Toolbar */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          zIndex: 1000,
          display: 'flex',
          gap: '0.5rem',
        }}
      >
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={handleDetectGPS}
          isLoading={isLocating}
          iconLeft={<Icon name="map-pin" size={14} />}
          style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
        >
          Use My GPS Location
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleResetBhopal}
          style={{ backgroundColor: 'white', borderColor: 'var(--color-slate-300)', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
        >
          Bhopal Center
        </Button>
      </div>

      {/* Helper pill at bottom left */}
      <div
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          zIndex: 1000,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          color: 'white',
          padding: '0.35rem 0.75rem',
          borderRadius: '20px',
          fontSize: '0.75rem',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          pointerEvents: 'none',
        }}
      >
        <span>📍 Pin: {currentLat.toFixed(5)}, {currentLng.toFixed(5)}</span>
        <span style={{ color: 'var(--color-teal-300)' }}>· Click or drag to adjust</span>
      </div>

      {gpsError && (
        <div
          style={{
            position: 'absolute',
            top: '50px',
            right: '10px',
            zIndex: 1000,
            backgroundColor: 'var(--color-danger-50)',
            color: 'var(--color-danger-700)',
            border: '1px solid var(--color-danger-200)',
            padding: '0.4rem 0.8rem',
            borderRadius: '6px',
            fontSize: '0.78rem',
          }}
        >
          {gpsError}
        </div>
      )}

      {/* Leaflet DOM Node */}
      <div ref={mapContainerRef} style={{ width: '100%', height }} />
    </div>
  );
}

export default LocationPickerMap;
