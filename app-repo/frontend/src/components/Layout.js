import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { getWhoami } from '../api';

const NAV = [
  { path: '/app/overview',     icon: '⬡', label: 'Overview',       sub: 'System Dashboard' },
  { path: '/app/architecture', icon: '◈', label: 'Architecture',   sub: 'Infra · K8s · App · CI/CD' },
  { path: '/app/k8s',          icon: '◎', label: 'K8s Features',   sub: 'HPA · Probe · Self-Healing' },
  { path: '/app/data',         icon: '⬙', label: 'Data Layer',     sub: 'MySQL · Redis Cache' },
  { path: '/app/cicd',         icon: '⟳', label: 'CI/CD Pipeline', sub: 'Jenkins · ArgoCD' },
];

function Clock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);
  const pad = n => String(n).padStart(2, '0');
  return (
    <div style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', letterSpacing: '.04em' }}>
      {pad(time.getHours())}:{pad(time.getMinutes())}:{pad(time.getSeconds())}
      <span style={{ fontSize: '.58rem', color: 'var(--text3)', marginLeft: '.5rem', fontWeight: 400 }}>
        {time.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
      </span>
    </div>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const visitor = JSON.parse(sessionStorage.getItem('visitor') || '{}');
  const [servingPod, setServingPod] = useState(null);

  useEffect(() => {
    getWhoami().then(r => setServingPod(r.data)).catch(() => {});
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem('visitor');
    navigate('/');
  };

  return (
    <div style={s.root}>
      <aside style={s.sidebar}>
        {/* Logo */}
        <div style={s.logo}>
          <div style={s.logoIcon}>◈</div>
          <div>
            <div style={s.logoName}>INFRA DEMO</div>
            <div style={s.logoSub}>Enterprise DevOps</div>
          </div>
        </div>

        {/* Clock + Visitor */}
        <div style={s.infoBox}>
          <Clock />
          <div style={s.divider} />
          <div style={s.visitorLabel}>방문자</div>
          <div style={s.visitorName}>{visitor.name || 'Guest'}</div>
          {visitor.purpose && <div style={s.visitorPurpose}>{visitor.purpose}</div>}
        </div>

        {/* Nav */}
        <nav style={s.nav}>
          {NAV.map(({ path, icon, label, sub }) => (
            <NavLink key={path} to={path}
              style={({ isActive }) => ({ ...s.navItem, ...(isActive ? s.navActive : {}) })}>
              <span style={s.navIcon}>{icon}</span>
              <div>
                <div style={s.navLabel}>{label}</div>
                <div style={s.navSub}>{sub}</div>
              </div>
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div style={s.footer}>
          <div style={s.infraInfo}>
            <div style={s.infraRow}><span style={s.infraDot} />ap-northeast-2 · 3 AZs</div>
            <div style={s.infraRow}><span style={s.infraDot} />K8s v1.30 · Calico</div>
            <div style={s.infraRow}><span style={s.infraDot} />Jenkins + ArgoCD</div>
          </div>
          {servingPod && (
            <div style={s.servedBy} title={`Backend Pod: ${servingPod.podName} (${servingPod.podIP})`}>
              <span style={s.servedByLabel}>SERVED BY</span>
              <span style={s.servedByPod}>{servingPod.podName}</span>
            </div>
          )}
          <div style={s.statusRow}>
            <span className="dot-pulse" style={s.onlineDot} />
            <span style={s.onlineText}>Cluster Online</span>
          </div>
          <a href="/swagger-ui.html" target="_blank" rel="noreferrer" style={s.swaggerLink}>
            ⧉ API Docs (Swagger)
          </a>
          <button style={s.logoutBtn} onClick={handleLogout}
            onMouseEnter={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.color = 'var(--text)'; }}
            onMouseLeave={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.color = 'var(--text2)'; }}>
            나가기
          </button>
        </div>
      </aside>

      <main style={s.main}>
        <Outlet />
      </main>
    </div>
  );
}

const s = {
  root: { display: 'flex', minHeight: '100vh', background: 'var(--bg)' },
  sidebar: {
    width: '236px', minWidth: '236px',
    background: 'var(--surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column',
    position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
    boxShadow: '1px 0 8px rgba(0,0,0,.04)',
  },
  logo: {
    display: 'flex', alignItems: 'center', gap: '.75rem',
    padding: '1.25rem 1.25rem 1.1rem',
    borderBottom: '1px solid var(--border)',
    background: 'linear-gradient(135deg, rgba(37,99,235,.04) 0%, rgba(37,99,235,.0) 100%)',
  },
  logoIcon: { fontSize: '1.4rem', color: 'var(--accent)' },
  logoName: { fontSize: '.72rem', fontWeight: 800, letterSpacing: '.14em', color: 'var(--accent)' },
  logoSub:  { fontSize: '.6rem', color: 'var(--text3)', marginTop: '2px', fontWeight: 500 },
  infoBox: {
    padding: '.9rem 1.25rem',
    borderBottom: '1px solid var(--border)',
    background: '#fafbfd',
  },
  divider: { height: '1px', background: 'var(--border)', margin: '.65rem 0' },
  visitorLabel: { fontSize: '.6rem', fontWeight: 700, color: 'var(--text3)', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: '.25rem' },
  visitorName:  { fontSize: '.9rem', fontWeight: 800, color: 'var(--text)' },
  visitorPurpose: { fontSize: '.68rem', color: 'var(--text2)', marginTop: '2px' },
  nav: { flex: 1, padding: '.8rem .65rem', display: 'flex', flexDirection: 'column', gap: '.15rem' },
  navItem: {
    display: 'flex', alignItems: 'center', gap: '.7rem',
    padding: '.65rem .85rem', borderRadius: '9px',
    color: 'var(--text2)', textDecoration: 'none',
    transition: 'all .15s', borderLeft: '3px solid transparent',
  },
  navActive: {
    background: 'rgba(37,99,235,.08)',
    color: 'var(--accent)',
    borderLeftColor: 'var(--accent)',
    boxShadow: 'inset 0 0 0 1px rgba(37,99,235,.1)',
  },
  navIcon:  { fontSize: '1rem', width: '20px', textAlign: 'center', flexShrink: 0 },
  navLabel: { fontSize: '.84rem', fontWeight: 700, lineHeight: 1.3 },
  navSub:   { fontSize: '.6rem', color: 'var(--text3)', lineHeight: 1.3, marginTop: '1px' },
  footer: {
    padding: '.9rem 1.25rem',
    borderTop: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', gap: '.6rem',
    background: '#fafbfd',
  },
  infraInfo: { display: 'flex', flexDirection: 'column', gap: '.22rem' },
  infraRow:  { display: 'flex', alignItems: 'center', gap: '.45rem', fontSize: '.65rem', color: 'var(--text3)' },
  infraDot:  { width: '5px', height: '5px', borderRadius: '50%', background: 'var(--border2)', flexShrink: 0 },
  servedBy: {
    display: 'flex', flexDirection: 'column', gap: '.1rem',
    background: 'rgba(37,99,235,.05)', border: '1px solid rgba(37,99,235,.15)',
    borderRadius: '7px', padding: '.4rem .6rem',
  },
  servedByLabel: { fontFamily: 'var(--mono)', fontSize: '.52rem', color: 'var(--text3)', letterSpacing: '.1em' },
  servedByPod: {
    fontFamily: 'var(--mono)', fontSize: '.6rem', fontWeight: 600, color: 'var(--accent)',
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  statusRow: { display: 'flex', alignItems: 'center', gap: '.4rem' },
  swaggerLink: {
    fontSize: '.65rem', color: 'var(--text2)', textDecoration: 'none',
    fontWeight: 500,
  },
  onlineDot: { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)', display: 'inline-block', flexShrink: 0 },
  onlineText: { fontSize: '.65rem', color: 'var(--success)', fontWeight: 700 },
  logoutBtn: {
    background: 'transparent', border: '1px solid var(--border)',
    borderRadius: '7px', padding: '.38rem .8rem',
    color: 'var(--text2)', fontSize: '.7rem',
    cursor: 'pointer', textAlign: 'left',
    transition: 'all .15s', fontFamily: 'var(--sans)', fontWeight: 500,
  },
  main: { flex: 1, padding: '2rem 2.25rem', overflowY: 'auto', minWidth: 0, background: 'var(--bg)' },
};
