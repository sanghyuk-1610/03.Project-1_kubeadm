import React, { useState, useEffect, useCallback } from 'react';
import { getJenkinsStatus, triggerJenkins, getArgoCDStatus, triggerArgoCD } from '../api';

const STEPS = ['Git Push', 'Jenkins Build', 'ECR Push', 'ArgoCD Sync', 'Deploy'];

export default function CiCd() {
  const [jenkins, setJenkins] = useState(null);
  const [argocd, setArgocd] = useState(null);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState({});

  const setLoad = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setRes = (k, v) => setResults(p => ({ ...p, [k]: v }));

  const refresh = useCallback(async () => {
    try {
      const [j, a] = await Promise.all([getJenkinsStatus(), getArgoCDStatus()]);
      setJenkins(j.data); setArgocd(a.data);
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 10000); return () => clearInterval(t); }, [refresh]);

  const act = async (key, fn) => {
    setLoad(key, true); setRes(key, null);
    try {
      const res = await fn();
      setRes(key, { ok: true, msg: res.data?.message });
    } catch (e) {
      setRes(key, { ok: false, msg: e.message });
    } finally { setLoad(key, false); refresh(); }
  };

  const syncOk = argocd?.syncStatus === 'Synced';
  const healthOk = argocd?.healthStatus === 'Healthy';
  const buildOk = jenkins?.result === 'SUCCESS';

  // 파이프라인 단계 상태 추정
  const stepStatus = [
    'done', // Git Push - 항상 완료 (빌드가 있으면)
    jenkins ? (buildOk ? 'done' : 'fail') : 'idle',
    jenkins ? (buildOk ? 'done' : 'idle') : 'idle',
    argocd ? (syncOk ? 'done' : 'pending') : 'idle',
    argocd ? (healthOk ? 'done' : 'pending') : 'idle',
  ];

  const stepColor = { done: 'var(--success)', fail: 'var(--danger)', pending: 'var(--warning)', idle: 'var(--border)' };

  return (
    <div>
      <div style={styles.pageHeader}>
        <div style={styles.pageTitle}>CI/CD Pipeline</div>
        <div style={styles.pageDesc}>Jenkins · ArgoCD 상태 확인 및 트리거</div>
      </div>

      {/* Pipeline flow */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">⟳ Pipeline Flow</div>
        <div style={styles.flow}>
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div style={styles.step}>
                <div style={{ ...styles.stepDot, background: stepColor[stepStatus[i]] }} />
                <span style={{ fontFamily: 'var(--mono)', fontSize: '0.75rem', color: stepStatus[i] === 'done' ? 'var(--text)' : 'var(--text2)' }}>{s}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div style={{ ...styles.connector, background: stepStatus[i] === 'done' ? 'var(--success)' : 'var(--border)' }} />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="grid-2">
        {/* Jenkins */}
        <div className="card">
          <div className="card-title">⚙ Jenkins — CI</div>
          {jenkins && (
            <div style={styles.statusBlock}>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>빌드 번호</span>
                <span className="mono">#{jenkins.number}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>결과</span>
                <span className={`badge ${buildOk ? 'badge-success' : 'badge-danger'}`}>{jenkins.result}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>소요시간</span>
                <span className="mono">{jenkins.duration}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>URL</span>
                <a href={jenkins.url} target="_blank" rel="noreferrer"
                  style={{ color: 'var(--accent)', fontSize: '0.75rem', fontFamily: 'var(--mono)' }}>
                  Jenkins 바로가기 ↗
                </a>
              </div>
            </div>
          )}
          <div className="divider" />
          <button className="btn btn-primary" disabled={loading.jenkins}
            onClick={() => act('jenkins', triggerJenkins)}>
            {loading.jenkins ? <span className="spinner" /> : '▶'} 빌드 트리거
          </button>
          {results.jenkins && (
            <div className={`result-box ${results.jenkins.ok ? 'success' : 'error'}`}>{results.jenkins.msg}</div>
          )}
        </div>

        {/* ArgoCD */}
        <div className="card">
          <div className="card-title">⟳ ArgoCD — CD</div>
          {argocd && (
            <div style={styles.statusBlock}>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>애플리케이션</span>
                <span className="mono">{argocd.name}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>Sync 상태</span>
                <span className={`badge ${syncOk ? 'badge-success' : 'badge-warning'}`}>{argocd.syncStatus}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>Health 상태</span>
                <span className={`badge ${healthOk ? 'badge-success' : 'badge-warning'}`}>{argocd.healthStatus}</span>
              </div>
              <div style={styles.statusRow}>
                <span style={styles.statusKey}>Revision</span>
                <span className="mono">{argocd.revision}</span>
              </div>
            </div>
          )}
          <div className="divider" />
          <button className="btn btn-primary" disabled={loading.argocd}
            onClick={() => act('argocd', triggerArgoCD)}>
            {loading.argocd ? <span className="spinner" /> : '⟳'} Sync 트리거
          </button>
          {results.argocd && (
            <div className={`result-box ${results.argocd.ok ? 'success' : 'error'}`}>{results.argocd.msg}</div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageHeader: { marginBottom: '1.5rem' },
  pageTitle: { fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.3rem' },
  pageDesc: { color: 'var(--text2)', fontSize: '0.85rem' },
  flow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0' },
  step: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', minWidth: '90px' },
  stepDot: { width: '12px', height: '12px', borderRadius: '50%', transition: 'background 0.3s' },
  connector: { flex: 1, height: '2px', minWidth: '20px', transition: 'background 0.3s', marginBottom: '20px' },
  statusBlock: { display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '0.5rem' },
  statusRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' },
  statusKey: { color: 'var(--text2)', fontSize: '0.8rem' },
};
