import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';

const NAV = [
  { path: '/app/architecture', icon: '⬡', label: 'Architecture' },
  { path: '/app/k8s',          icon: '◎', label: 'K8s Features' },
  { path: '/app/data',         icon: '⬙', label: 'Data Layer' },
  { path: '/app/cicd',         icon: '⟳', label: 'CI/CD Pipeline' },
];

export default function Layout() {
  const navigate = useNavigate();
  const visitor = JSON.parse(sessionStorage.getItem('visitor') || '{}');

  const handleLogout = () => {
    sessionStorage.removeItem('visitor');
    navigate('/');
  };

  return (
    <div style={styles.root}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        {/* Logo */}
        <div style={styles.logo}>
          <span style={styles.logoIcon}>◈</span>
          <div>
            <div style={styles.logoTitle}>INFRA DEMO</div>
            <div style={styles.logoSub}>v1.0.0 · hyuk-1610</div>
          </div>
        </div>

        {/* Visitor info */}
        <div style={styles.visitorBox}>
          <div style={styles.visitorLabel}>// VISITOR</div>
          <div style={styles.visitorName}>{visitor.name || 'Guest'}</div>
          <div style={styles.visitorPurpose}>{visitor.purpose || ''}</div>
        </div>

        {/* Nav */}
        <nav style={styles.nav}>
          {NAV.map(({ path, icon, label }) => (
            <NavLink
              key={path} to={path}
              style={({ isActive }) => ({
                ...styles.navItem,
                ...(isActive ? styles.navItemActive : {}),
              })}
            >
              <span style={styles.navIcon}>{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div style={styles.sidebarFooter}>
          <div style={styles.statusDot}>
            <span style={{...styles.dot, background: 'var(--success)'}} className="dot-pulse" />
            <span style={styles.statusText}>Cluster Online</span>
          </div>
          <button style={styles.logoutBtn} onClick={handleLogout}>← 나가기</button>
        </div>
      </aside>

      {/* Main */}
      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

const styles = {
  root: { display: 'flex', minHeight: '100vh', background: 'var(--bg)' },
  sidebar: {
    width: '220px', minWidth: '220px',
    background: 'var(--bg2)',
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column',
    padding: '1.5rem 0',
  },
  logo: {
    display: 'flex', alignItems: 'center', gap: '0.75rem',
    padding: '0 1.25rem 1.5rem',
    borderBottom: '1px solid var(--border)',
  },
  logoIcon: { fontSize: '1.4rem', color: 'var(--accent)' },
  logoTitle: { fontFamily: 'var(--mono)', fontSize: '0.75rem', letterSpacing: '0.2em', color: 'var(--accent)' },
  logoSub: { fontFamily: 'var(--mono)', fontSize: '0.6rem', color: 'var(--text2)', marginTop: '2px' },
  visitorBox: {
    padding: '1rem 1.25rem',
    borderBottom: '1px solid var(--border)',
  },
  visitorLabel: { fontFamily: 'var(--mono)', fontSize: '0.6rem', color: 'var(--accent)', letterSpacing: '0.15em', marginBottom: '0.3rem' },
  visitorName: { fontSize: '0.9rem', fontWeight: 700, color: 'var(--text)' },
  visitorPurpose: { fontSize: '0.7rem', color: 'var(--text2)', marginTop: '2px' },
  nav: { flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  navItem: {
    display: 'flex', alignItems: 'center', gap: '0.6rem',
    padding: '0.65rem 0.75rem',
    borderRadius: '8px',
    color: 'var(--text2)',
    textDecoration: 'none',
    fontSize: '0.85rem',
    transition: 'all 0.15s',
    fontWeight: 600,
  },
  navItemActive: {
    background: 'rgba(0,102,255,0.12)',
    color: 'var(--text)',
    borderLeft: '2px solid var(--accent2)',
  },
  navIcon: { fontSize: '1rem', width: '20px', textAlign: 'center' },
  sidebarFooter: {
    padding: '1rem 1.25rem',
    borderTop: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', gap: '0.75rem',
  },
  statusDot: { display: 'flex', alignItems: 'center', gap: '0.4rem' },
  dot: { width: '6px', height: '6px', borderRadius: '50%', display: 'inline-block' },
  statusText: { fontFamily: 'var(--mono)', fontSize: '0.65rem', color: 'var(--text2)' },
  logoutBtn: {
    background: 'transparent', border: 'none',
    color: 'var(--text2)', fontSize: '0.7rem',
    fontFamily: 'var(--mono)', cursor: 'pointer', textAlign: 'left',
  },
  main: { flex: 1, padding: '2rem', overflowY: 'auto' },
};
