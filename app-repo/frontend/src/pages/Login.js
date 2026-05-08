import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createVisitor } from '../api';

const PURPOSES = [
  '포트폴리오 검토',
  '면접 준비',
  '기술 검토',
  '채용 담당자',
  '기타',
];

export default function Login({ onLogin }) {
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !purpose) { setError('이름과 방문 목적을 모두 입력해주세요.'); return; }
    setLoading(true); setError('');
    try {
      const res = await createVisitor(name.trim(), purpose);
      sessionStorage.setItem('visitor', JSON.stringify(res.data));
      onLogin();
      navigate('/app/architecture');
    } catch {
      setError('서버 연결 실패. 잠시 후 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* BG grid */}
      <div style={styles.grid} />

      <div style={styles.box}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.logo}>
            <span style={styles.logoIcon}>◈</span>
            <span style={styles.logoText}>INFRA DEMO</span>
          </div>
          <p style={styles.subtitle}>
            Enterprise DevOps Infrastructure<br />
            <span style={styles.subtitleAccent}>Live Demo Dashboard</span>
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>// NAME</label>
            <input
              style={styles.input}
              type="text"
              placeholder="이름을 입력하세요"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>// PURPOSE</label>
            <div style={styles.purposeGrid}>
              {PURPOSES.map(p => (
                <button
                  key={p} type="button"
                  style={{...styles.purposeBtn, ...(purpose === p ? styles.purposeBtnActive : {})}}
                  onClick={() => setPurpose(p)}
                >{p}</button>
              ))}
            </div>
          </div>

          {error && <p style={styles.error}>⚠ {error}</p>}

          <button type="submit" style={styles.submit} disabled={loading}>
            {loading ? <><span className="spinner" /> 연결 중...</> : '입장하기 →'}
          </button>
        </form>

        {/* Footer */}
        <p style={styles.footer}>
          방문 기록은 MySQL DB에 저장됩니다.
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: 'var(--bg)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  grid: {
    position: 'absolute', inset: 0,
    backgroundImage: `
      linear-gradient(rgba(0,212,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,212,255,0.03) 1px, transparent 1px)
    `,
    backgroundSize: '40px 40px',
  },
  box: {
    position: 'relative',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '16px',
    padding: '3rem 2.5rem',
    width: '100%',
    maxWidth: '440px',
    boxShadow: '0 0 80px rgba(0,212,255,0.05)',
  },
  header: { textAlign: 'center', marginBottom: '2.5rem' },
  logo: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem' },
  logoIcon: { fontSize: '1.5rem', color: 'var(--accent)' },
  logoText: { fontFamily: 'var(--mono)', fontSize: '1rem', letterSpacing: '0.3em', color: 'var(--accent)' },
  subtitle: { color: 'var(--text2)', fontSize: '0.85rem', lineHeight: 1.6 },
  subtitleAccent: { color: 'var(--text)', fontWeight: 700 },
  form: { display: 'flex', flexDirection: 'column', gap: '1.5rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  label: { fontFamily: 'var(--mono)', fontSize: '0.65rem', color: 'var(--accent)', letterSpacing: '0.15em' },
  input: {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '0.75rem 1rem',
    color: 'var(--text)',
    fontFamily: 'var(--mono)',
    fontSize: '0.9rem',
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  purposeGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' },
  purposeBtn: {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '0.6rem',
    color: 'var(--text2)',
    fontFamily: 'var(--sans)',
    fontSize: '0.8rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  purposeBtnActive: {
    background: 'rgba(0,102,255,0.15)',
    border: '1px solid var(--accent2)',
    color: 'var(--text)',
  },
  error: { color: 'var(--danger)', fontFamily: 'var(--mono)', fontSize: '0.75rem' },
  submit: {
    background: 'var(--accent2)',
    border: 'none',
    borderRadius: '8px',
    padding: '0.9rem',
    color: '#fff',
    fontFamily: 'var(--mono)',
    fontSize: '0.85rem',
    letterSpacing: '0.1em',
    cursor: 'pointer',
    transition: 'all 0.2s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  footer: {
    textAlign: 'center',
    marginTop: '1.5rem',
    color: 'var(--text2)',
    fontFamily: 'var(--mono)',
    fontSize: '0.65rem',
    opacity: 0.6,
  },
};
