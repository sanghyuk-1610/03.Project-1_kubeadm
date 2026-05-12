import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createVisitor } from '../api';

const PURPOSES = ['포트폴리오 검토', '면접 준비', '기술 검토', '채용 담당자', '기타'];

const BOOT_LINES = [
  { text: 'Connecting to Kubernetes cluster...', done: false },
  { text: 'Loading AWS resource topology...', done: false },
  { text: 'Jenkins CI/CD pipeline: reachable', done: true },
  { text: 'ArgoCD sync status: Synced', done: true },
  { text: 'All systems operational', done: true },
];

export default function Login({ onLogin }) {
  const [name, setName]       = useState('');
  const [purpose, setPurpose] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [bootIdx, setBootIdx] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (bootIdx < BOOT_LINES.length) {
      const t = setTimeout(() => setBootIdx(i => i + 1), 280);
      return () => clearTimeout(t);
    }
  }, [bootIdx]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !purpose) { setError('이름과 방문 목적을 모두 입력해주세요.'); return; }
    setLoading(true); setError('');
    try {
      const res = await createVisitor(name.trim(), purpose);
      sessionStorage.setItem('visitor', JSON.stringify(res.data));
      onLogin();
      navigate('/app/overview');
    } catch {
      setError('서버 연결 실패. 잠시 후 다시 시도해주세요.');
    } finally { setLoading(false); }
  };

  return (
    <div style={s.wrap}>
      <div style={s.layout}>
        {/* Left */}
        <div style={s.left}>
          <div style={s.brand}>
            <div style={s.brandIcon}>◈</div>
            <div>
              <div style={s.brandName}>INFRA DEMO</div>
              <div style={s.brandSub}>hyuk-1610.com</div>
            </div>
          </div>

          <div style={s.headline}>
            <div style={s.headlineMain}>Enterprise</div>
            <div style={s.headlineMain}>DevOps</div>
            <div style={s.headlineSub}>Dashboard</div>
          </div>

          <div style={s.description}>
            AWS 3-Tier 인프라 · Kubernetes 클러스터 구조,<br />
            HPA · Probe · Self-Healing 직접 테스트,<br />
            MySQL · Redis · Jenkins · ArgoCD 연동 시연
          </div>

          {/* Terminal window */}
          <div style={s.terminal}>
            <div style={s.termBar}>
              <div style={{ ...s.termDot, background: '#ef4444' }} />
              <div style={{ ...s.termDot, background: '#f59e0b' }} />
              <div style={{ ...s.termDot, background: '#22c55e' }} />
              <span style={s.termTitle}>system.log</span>
            </div>
            <div style={s.termBody}>
              {BOOT_LINES.slice(0, bootIdx).map((line, i) => (
                <div key={i} style={{ ...s.termLine, animation: 'fadeIn .2s ease both', animationDelay: `${i * 0.05}s` }}>
                  <span style={{ color: line.done ? '#22c55e' : '#94a3b8', marginRight: '.5rem' }}>{line.done ? '✓' : '›'}</span>
                  <span style={{ color: line.done ? '#d1fae5' : '#94a3b8' }}>{line.text}</span>
                </div>
              ))}
              {bootIdx < BOOT_LINES.length && (
                <span style={{ color: '#64748b', animation: 'pulse 1s ease infinite' }}>▋</span>
              )}
            </div>
          </div>

          <div style={s.stack}>
            {['React', 'Spring Boot', 'Kubernetes', 'AWS', 'Terraform', 'Jenkins', 'ArgoCD', 'Prometheus'].map(t => (
              <span key={t} style={s.stackTag}>{t}</span>
            ))}
          </div>
        </div>

        {/* Right: Form */}
        <div style={s.formWrap}>
          <div style={s.formBox}>
            <div style={s.formHeader}>
              <div style={s.formTitle}>방문자 등록</div>
              <div style={s.formSub}>입력 정보는 MySQL DB에 기록됩니다</div>
            </div>

            <form onSubmit={handleSubmit} style={s.form}>
              <div style={s.field}>
                <label style={s.label}>이름</label>
                <input
                  style={s.input}
                  type="text"
                  placeholder="이름을 입력하세요"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  autoFocus
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.target.style.borderColor = 'var(--border)'}
                />
              </div>

              <div style={s.field}>
                <label style={s.label}>방문 목적</label>
                <div style={s.purposeGrid}>
                  {PURPOSES.map(p => (
                    <button key={p} type="button"
                      style={{ ...s.purposeBtn, ...(purpose === p ? s.purposeActive : {}) }}
                      onClick={() => setPurpose(p)}>
                      {purpose === p && <span style={{ marginRight: '.2rem', color: 'var(--accent)' }}>✓</span>}
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {error && <div style={s.errBox}>{error}</div>}

              <button type="submit" style={s.submit} disabled={loading}>
                {loading ? <><span className="spinner" style={{ borderTopColor: '#fff' }} /> 연결 중...</> : '입장하기 →'}
              </button>
            </form>

            <div style={s.statusRow}>
              {[['MySQL', '8.0'], ['Redis', '7'], ['K8s', 'v1.30']].map(([sname, ver]) => (
                <div key={sname} style={s.statusItem}>
                  <span className="dot-pulse" style={s.statusDot} />
                  <span style={s.statusName}>{sname}</span>
                  <span style={s.statusVer}>{ver}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  wrap: {
    minHeight: '100vh',
    background: 'var(--bg)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '2rem',
  },
  layout: {
    display: 'flex', gap: '3rem', alignItems: 'center',
    width: '100%', maxWidth: '920px',
  },
  left: { flex: 1, display: 'flex', flexDirection: 'column', gap: '1.75rem' },
  brand: { display: 'flex', alignItems: 'center', gap: '.75rem' },
  brandIcon: { fontSize: '1.6rem', color: 'var(--accent)' },
  brandName: { fontSize: '.72rem', fontWeight: 800, letterSpacing: '.2em', color: 'var(--accent)' },
  brandSub:  { fontSize: '.62rem', color: 'var(--text3)', marginTop: '2px' },
  headline: { lineHeight: 1.1 },
  headlineMain: { fontSize: '2.8rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-.03em' },
  headlineSub:  { fontSize: '2.8rem', fontWeight: 800, color: 'var(--accent)', letterSpacing: '-.03em' },
  description: {
    color: 'var(--text2)', fontSize: '.85rem', lineHeight: 1.85,
    borderLeft: '3px solid var(--accent)', paddingLeft: '1rem',
  },
  terminal: {
    border: '1px solid #334155',
    borderRadius: '10px',
    overflow: 'hidden',
    boxShadow: '0 4px 20px rgba(0,0,0,.15)',
  },
  termBar: {
    background: '#1e293b',
    padding: '.45rem .8rem',
    display: 'flex', alignItems: 'center', gap: '.35rem',
    borderBottom: '1px solid #334155',
  },
  termDot: { width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0 },
  termTitle: { fontSize: '.62rem', color: '#64748b', marginLeft: '.5rem', fontFamily: 'var(--mono)' },
  termBody: {
    background: '#0f172a',
    padding: '.9rem 1rem',
    fontFamily: 'var(--mono)', fontSize: '.7rem', lineHeight: 1.9,
    minHeight: '110px',
  },
  termLine: { display: 'flex', alignItems: 'center' },
  stack: { display: 'flex', flexWrap: 'wrap', gap: '.35rem' },
  stackTag: {
    fontSize: '.68rem', fontWeight: 500,
    padding: '.25rem .65rem', borderRadius: '20px',
    background: 'var(--surface)', border: '1px solid var(--border)',
    color: 'var(--text2)',
  },
  formWrap: { width: '360px', flexShrink: 0 },
  formBox: {
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: '14px', padding: '2rem',
    boxShadow: 'var(--shadow-lg)',
  },
  formHeader: { marginBottom: '1.75rem' },
  formTitle: { fontSize: '1.2rem', fontWeight: 800, marginBottom: '.3rem', color: 'var(--text)' },
  formSub:   { fontSize: '.72rem', color: 'var(--text2)' },
  form: { display: 'flex', flexDirection: 'column', gap: '1.25rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '.4rem' },
  label: { fontSize: '.78rem', fontWeight: 600, color: 'var(--text2)' },
  input: {
    background: 'var(--bg)', border: '1.5px solid var(--border)',
    borderRadius: '8px', padding: '.7rem .9rem',
    color: 'var(--text)', fontFamily: 'var(--sans)', fontSize: '.9rem',
    outline: 'none', transition: 'border-color .15s',
  },
  purposeGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.35rem' },
  purposeBtn: {
    background: 'var(--bg)', border: '1.5px solid var(--border)',
    borderRadius: '7px', padding: '.5rem',
    color: 'var(--text2)', fontFamily: 'var(--sans)',
    fontSize: '.75rem', cursor: 'pointer', transition: 'all .15s',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  purposeActive: {
    background: 'rgba(37,99,235,.06)', border: '1.5px solid rgba(37,99,235,.35)',
    color: 'var(--text)',
  },
  errBox: {
    background: 'rgba(220,38,38,.06)', border: '1px solid rgba(220,38,38,.25)',
    borderRadius: '7px', padding: '.5rem .75rem',
    color: 'var(--danger)', fontSize: '.73rem',
  },
  submit: {
    background: 'var(--accent)', border: 'none', borderRadius: '8px', padding: '.9rem',
    color: '#fff', fontFamily: 'var(--sans)', fontSize: '.88rem',
    fontWeight: 700, cursor: 'pointer',
    transition: 'background .15s', display: 'flex', alignItems: 'center',
    justifyContent: 'center', gap: '.5rem',
    boxShadow: '0 2px 8px rgba(37,99,235,.3)',
  },
  statusRow: {
    display: 'flex', justifyContent: 'space-around',
    marginTop: '1.5rem', paddingTop: '1.25rem',
    borderTop: '1px solid var(--border)',
  },
  statusItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.25rem' },
  statusDot: {
    width: '6px', height: '6px', borderRadius: '50%',
    background: 'var(--success)', display: 'inline-block',
  },
  statusName: { fontSize: '.72rem', fontWeight: 600, color: 'var(--text)' },
  statusVer:  { fontFamily: 'var(--mono)', fontSize: '.58rem', color: 'var(--text3)' },
};
