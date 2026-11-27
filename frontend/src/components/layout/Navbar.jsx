import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../common/Icon';
import Button from '../common/Button';
import Badge from '../common/Badge';
import { useAuth } from '../../context/AuthContext';
import NotificationCenter from '../notifications/NotificationCenter';

/**
 * Responsive Top Navigation Bar with CivicPulse branding, smooth anchor links,
 * authenticated user state indicators, and responsive mobile drawer.
 */
export function Navbar({ onAuthClick = null }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = [
    { label: 'Home', href: '/#home' },
    { label: 'City Map', href: '/map' },
    { label: 'About', href: '/#about' },
    { label: 'How It Works', href: '/#how-it-works' },
    { label: 'Features', href: '/#features' },
    { label: 'Categories', href: '/#categories' },
    { label: 'Statistics', href: '/#stats' },
  ];

  const handleLinkClick = () => {
    setIsMobileMenuOpen(false);
  };

  const getUserDashboardPath = () => {
    if (user?.role === 'OFFICER') return '/officer/dashboard';
    if (user?.role === 'ADMIN') return '/admin/dashboard';
    return '/citizen/dashboard';
  };

  const handleLogin = () => {
    handleLinkClick();
    if (onAuthClick) onAuthClick('login');
    else navigate('/login');
  };

  const handleGetStarted = () => {
    handleLinkClick();
    if (onAuthClick) onAuthClick('get-started');
    else navigate('/register');
  };

  const handleLogout = async () => {
    handleLinkClick();
    await logout();
    navigate('/');
  };

  return (
    <header className="cp-navbar">
      <div className="cp-container cp-navbar-inner">
        {/* Brand Logo & Title */}
        <Link to="/" className="cp-brand">
          <div className="cp-brand-logo">
            <Icon name="pulse" size={20} />
          </div>
          <div className="cp-brand-name">
            CivicPulse
            <span className="cp-brand-badge">Bhopal</span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="cp-nav-links" aria-label="Main Navigation">
          {navLinks.map((link) => {
            if (link.href.startsWith('/#')) {
              return (
                <a
                  key={link.label}
                  href={link.href}
                  className="cp-nav-link"
                >
                  {link.label}
                </a>
              );
            }
            return (
              <Link
                key={link.label}
                to={link.href}
                className="cp-nav-link"
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Action Buttons */}
        <div className="cp-navbar-actions">
          {isAuthenticated && user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <NotificationCenter />
              <Badge variant={user.role === 'ADMIN' ? 'warning' : 'primary'} size="sm">
                {user.role}
              </Badge>
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigate(getUserDashboardPath())}
              >
                Dashboard
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleLogout}
                className="cp-nav-auth-btn"
              >
                Sign Out
              </Button>
            </div>
          ) : (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleLogin}
                className="cp-nav-auth-btn"
              >
                Login
              </Button>

              <Button
                size="sm"
                variant="primary"
                onClick={handleGetStarted}
                iconRight={<Icon name="arrow-right" size={14} />}
              >
                Get Started
              </Button>
            </>
          )}

          {/* Mobile Menu Hamburger */}
          <button
            type="button"
            className="cp-mobile-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle mobile menu"
            aria-expanded={isMobileMenuOpen}
          >
            <Icon name={isMobileMenuOpen ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {isMobileMenuOpen && (
        <div className="cp-mobile-drawer">
          <div className="cp-mobile-drawer-links">
            {navLinks.map((link) => {
              if (link.href.startsWith('/#')) {
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    className="cp-mobile-drawer-link"
                    onClick={handleLinkClick}
                  >
                    {link.label}
                  </a>
                );
              }
              return (
                <Link
                  key={link.label}
                  to={link.href}
                  className="cp-mobile-drawer-link"
                  onClick={handleLinkClick}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="cp-mobile-drawer-actions">
            {isAuthenticated && user ? (
              <>
                <Button
                  variant="primary"
                  size="md"
                  style={{ width: '100%', marginBottom: '0.5rem' }}
                  onClick={() => {
                    handleLinkClick();
                    navigate(getUserDashboardPath());
                  }}
                >
                  Go to {user.role} Dashboard
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  style={{ width: '100%' }}
                  onClick={handleLogout}
                >
                  Sign Out ({user.email})
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="md"
                  style={{ width: '100%' }}
                  onClick={handleLogin}
                >
                  Citizen / Officer Login
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  style={{ width: '100%' }}
                  onClick={handleGetStarted}
                >
                  Get Started Now
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
