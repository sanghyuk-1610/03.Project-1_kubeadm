import React, { useState, useEffect, useCallback } from 'react';
import { getHpa, getPods, startLoad, stopLoad, getLoadStatus,
         setLivenessFail, setLivenessPass, setReadinessFail,
         setReadinessPass, getProbeStatus, deletePod } from '../api';

export default function K8sFeatures() {
  const [hpa, setHpa] = useState(null);
  const [pods, setPods] = useState([]);
  const [loadRunning, setLoadRunning] = useState(false);
  const [probeStatus, setProbeStatus] = useState({ livenessFailMode: false, readinessFailMode: false });
  const [result, setResult] = useState({});
  const [loading, setLoading] = useState({});

  const setLoad = (key, val) => setLoading(p => ({ ...p, [key]: val }));
  const setRes = (key, val) => setResult(p => ({ ...p, [key]: val }));

  const refresh = useCallback(async () => {
    try {
      const [h, p, l, pr] = await Promise.all([getHpa(), getPods('app'), getLoadStatus(), getProbeStatus()]);
      setHpa(h.data); setPods(p.data);
      setLoadRunning(l.data.running); setProbeStatus(pr.data);
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);

  const act = async (key, fn, successMsg) => {
    setLoad(key, true); setRes(key, '');
    try {
      const res = await fn();
      setRes(key, { ok: true, msg: res.data?.message || successMsg });
    } catch (e) {
      setRes(key, { ok: false, msg: e.message });
    } finally { setLoad(key, false); refresh(); }
  };

  return (
    <div>
      <div style={styles.pageHeader}>
        <div style={styles.pageTitle}>K8s Features</div>
        <div style={styles.pageDesc}>HPA · Probe · Self-Healing 직접 테스트</div>
      </div>

      {/* HPA */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">⚡ HPA — Horizontal Pod Autoscaler</div>
        {hpa && (
          <div style={styles.hpaGrid}>
            <div style={styles.statBox}>
              <div style={styles.statLabel}>CURRENT REPLICAS</div>
              <div className="stat-number">{hpa.currentReplicas}</div>
            </div>
            <div style={styles.statBox}>
              <div style={styles.statLabel}>MAX REPLICAS</div>
              <div className="stat-number" style={{ color: 'var(--text2)' }}>{hpa.maxReplicas}</div>
            </div>
            <div style={styles.statBox}>
              <div style={styles.statLabel}>CPU USAGE</div>
              <div className="stat-number" style={{ color: hpa.currentCpuPercent > 60 ? 'var(--danger)' : 'var(--success)' }}>
                {hpa.currentCpuPercent}%
              </div>
            </div>
            <div style={styles.statBox}>
              <div style={styles.statLabel}>TARGET</div>
              <div className="stat-number" style={{ color: 'var(--text2)' }}>{hpa.targetCpuPercent}%</div>
            </div>
          </div>
        )}
        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button className="btn btn-danger" disabled={loadRunning || loading.load}
            onClick={() => act('load', startLoad, '부하 발생 시작')}>
            {loading.load ? <span className="spinner" /> : '🔥'} 부하 발생
          </button>
          <button className="btn btn-success" disabled={!loadRunning || loading.stopLoad}
            onClick={() => act('stopLoad', stopLoad, '부하 중단')}>
            ■ 부하 중단
          </button>
          <span style={styles.hint}>부하 발생 후 CPU {hpa?.targetCpuPercent || 60}% 초과 시 자동 스케일 아웃</span>
        </div>
        {result.load && <div className={`result-box ${result.load.ok ? 'success' : 'error'}`}>{result.load.msg}</div>}
        {result.stopLoad && <div className={`result-box ${result.stopLoad.ok ? 'success' : 'error'}`}>{result.stopLoad.msg}</div>}
      </div>

      {/* Probe */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">💊 Probe 테스트</div>
        <div className="grid-2">
          {/* Liveness */}
          <div style={styles.probeBox}>
            <div style={styles.probeHeader}>
              <span>Liveness Probe</span>
              <span className={`badge ${probeStatus.livenessFailMode ? 'badge-danger' : 'badge-success'}`}>
                {probeStatus.livenessFailMode ? 'FAIL MODE' : 'HEALTHY'}
              </span>
            </div>
            <p style={styles.probeDesc}>실패 유발 시 K8s가 Pod를 재시작합니다. /healthz → 500 반환</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-danger" onClick={() => act('lf', setLivenessFail)}
                disabled={loading.lf}>실패 유발</button>
              <button className="btn btn-success" onClick={() => act('lp', setLivenessPass)}
                disabled={loading.lp}>정상 복구</button>
            </div>
          </div>
          {/* Readiness */}
          <div style={styles.probeBox}>
            <div style={styles.probeHeader}>
              <span>Readiness Probe</span>
              <span className={`badge ${probeStatus.readinessFailMode ? 'badge-warning' : 'badge-success'}`}>
                {probeStatus.readinessFailMode ? 'NOT READY' : 'READY'}
              </span>
            </div>
            <p style={styles.probeDesc}>실패 유발 시 Endpoint에서 제거되어 트래픽이 차단됩니다.</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-danger" onClick={() => act('rf', setReadinessFail)}
                disabled={loading.rf}>실패 유발</button>
              <button className="btn btn-success" onClick={() => act('rp', setReadinessPass)}
                disabled={loading.rp}>정상 복구</button>
            </div>
          </div>
        </div>
      </div>

      {/* Self-Healing */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">🔁 Self-Healing — Pod 강제 삭제</div>
        <p style={{ color: 'var(--text2)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          Pod를 강제 삭제하면 ReplicaSet이 자동으로 새 Pod를 생성합니다.
        </p>
        <div style={styles.podList}>
          {pods.filter(p => p.name.startsWith('backend') || p.name.startsWith('frontend')).map(pod => (
            <div key={pod.name} style={styles.podRow}>
              <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text2)' }}>{pod.name}</span>
              <span className={`badge ${pod.status === 'Running' ? 'badge-success' : 'badge-warning'}`}>{pod.status}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>{pod.nodeName}</span>
              <button className="btn btn-danger" style={{ padding: '0.25rem 0.6rem', fontSize: '0.7rem' }}
                onClick={() => act(`del_${pod.name}`, () => deletePod(pod.namespace, pod.name))}>
                삭제
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* All Pods */}
      <div className="card">
        <div className="card-title">◎ Pod 현황 (app namespace)</div>
        <div style={styles.podList}>
          {pods.map(pod => (
            <div key={pod.name} style={styles.podRow}>
              <span className="mono" style={{ fontSize: '0.8rem' }}>{pod.name}</span>
              <span className={`badge ${pod.status === 'Running' ? 'badge-success' : 'badge-warning'}`}>{pod.status}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>{pod.nodeName}</span>
              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text2)' }}>{pod.podIP}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageHeader: { marginBottom: '1.5rem' },
  pageTitle: { fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.3rem' },
  pageDesc: { color: 'var(--text2)', fontSize: '0.85rem' },
  hpaGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' },
  statBox: { background: 'var(--bg2)', borderRadius: '8px', padding: '1rem', textAlign: 'center' },
  statLabel: { fontFamily: 'var(--mono)', fontSize: '0.6rem', color: 'var(--text2)', letterSpacing: '0.1em', marginBottom: '0.5rem' },
  hint: { color: 'var(--text2)', fontSize: '0.75rem', fontFamily: 'var(--mono)', alignSelf: 'center' },
  probeBox: { background: 'var(--bg2)', borderRadius: '10px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  probeHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700 },
  probeDesc: { color: 'var(--text2)', fontSize: '0.8rem', lineHeight: 1.5 },
  podList: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  podRow: {
    display: 'grid', gridTemplateColumns: '1fr auto auto auto',
    alignItems: 'center', gap: '0.75rem',
    background: 'var(--bg2)', borderRadius: '8px', padding: '0.6rem 0.75rem',
  },
};
