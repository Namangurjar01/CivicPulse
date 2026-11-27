import React from 'react';
import Icon from '../common/Icon';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="cp-footer">
      <div className="cp-container">
        <div className="cp-footer-grid">
          {/* Brand Info */}
          <div className="cp-footer-brand">
            <div className="cp-brand" style={{ marginBottom: '1rem' }}>
              <div className="cp-brand-logo">
                <Icon name="pulse" size={20} />
              </div>
              <div className="cp-brand-name" style={{ color: '#ffffff' }}>
                CivicPulse
                <span className="cp-brand-badge">Bhopal</span>
              </div>
            </div>
            <p className="cp-footer-text">
              India's Local Problem Intelligence Platform. Empowering residents, ward field engineers,
              and city administrators to collaboratively identify, track, and proactively resolve local civic challenges.
            </p>
            <div className="cp-footer-jurisdiction">
              <Icon name="map-pin" size={14} />
              <span>Bhopal Municipal Corporation (BMC) · Madhya Pradesh, India</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="cp-footer-links-group">
            <h4 className="cp-footer-heading">Platform</h4>
            <ul className="cp-footer-links">
              <li><a href="#home">Home</a></li>
              <li><a href="#categories">Civic Categories</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#features">Features</a></li>
              <li><a href="#stats">Demonstration Telemetry</a></li>
            </ul>
          </div>

          {/* Core Problem Domains */}
          <div className="cp-footer-links-group">
            <h4 className="cp-footer-heading">Civic Categories</h4>
            <ul className="cp-footer-links">
              <li><a href="#categories">Potholes & Road Works</a></li>
              <li><a href="#categories">Solid Waste & Sanitation</a></li>
              <li><a href="#categories">Streetlights & Electrical</a></li>
              <li><a href="#categories">Water Supply & Leakages</a></li>
              <li><a href="#categories">Drainage & Sewage Outflows</a></li>
            </ul>
          </div>

          {/* Governance & Project Info */}
          <div className="cp-footer-links-group">
            <h4 className="cp-footer-heading">Architecture & Trust</h4>
            <p className="cp-footer-text" style={{ fontSize: '0.8125rem', marginBottom: '0.75rem' }}>
              Built with open geospatial standards (PostGIS + Leaflet), fast asynchronous services (FastAPI),
              and predictive machine learning (Scikit-learn DBSCAN clustering).
            </p>
            <div className="cp-demo-disclaimer">
              <Icon name="info" size={14} />
              <span>Demo Notice: Figures and status pins are simulated for platform verification.</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="cp-footer-bottom">
          <p>© {currentYear} CivicPulse Platform. Engineered for Transparent Urban Redressal.</p>
          <div className="cp-flex cp-gap-4">
            <a href="#home" className="cp-footer-sublink">Back to Top</a>
            <span style={{ color: 'var(--color-slate-600)' }}>•</span>
            <span className="cp-footer-sublink">WGS84 EPSG:4326 PostGIS Enabled</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
