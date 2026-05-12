import React, { useState, useEffect, useCallback } from 'react';
import { getHpa, getPods, getNodes, startLoad, stopLoad, getLoadStatus,
         setLivenessFail, setLivenessPass, setReadinessFail,
         setReadinessPass, getProbeStatus, deletePod } from '../api';

/* ── CPU Gauge ──────────────────────────────────────────── */
function CpuGauge({ percent = 0, target = 60 }) {
  const r = 50, cx = 60, cy = 60;
  const circ = 2 * Math.PI * r;
  const color = percent > target ? 'var(--danger)' : percent > target * 0.7 ? 'var(--warning)' : 'var(--success)';
  return (
    <div style={{ position: 'relative', width: '120px', height: '120px' }}>
      <svg width="120" height="120" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth="7" />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color}
          strokeWidth="7" strokeDasharray={`${circ * (percent / 100)} ${circ}`}
          strokeLinecap="round" style={{ transition: 'stroke-dasharray .5s ease, stroke .3s' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '1.25rem', fontWeight: 800, color, lineHeight: 1 }}>{percent}%</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.52rem', color: 'var(--text2)', marginTop: '2px' }}>CPU</div>
      </div>
    </div>
  );
}

/* ── Replica Bar ────────────────────────────────────────── */
function ReplicaBar({ current = 0, max = 10 }) {
  return (
    <div>
      <div style={{ display: 'flex', gap: '.25rem', flexWrap: 'wrap', marginBottom: '.3rem' }}>
        {Array.from({ length: max }).map((_, i) => (
          <div key={i} style={{
            width: '16px', height: '16px', borderRadius: '3px',
            background: i < current ? 'var(--accent)' : 'var(--border)',
            border: `1px solid ${i < current ? 'var(--border2)' : 'var(--border)'}`,
            transition: 'background .3s',
          }} />
        ))}
      </div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text2)' }}>
        {current} / {max} replicas
      </div>
    </div>
  );
}

/* ── Pod Card ───────────────────────────────────────────── */
function PodCard({ pod, onDelete, deleting }) {
  const running = pod.status === 'Running';
  const isApp = pod.name.startsWith('backend') || pod.name.startsWith('frontend');
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '.75rem', display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.4rem' }}>
        <span className="dot-pulse" style={{ width: '6px', height: '6px', borderRadius: '50%', background: running ? 'var(--success)' : 'var(--warning)', display: 'inline-block', flexShrink: 0 }} />
        <span className={`badge ${running ? 'badge-success' : 'badge-warning'}`}>{pod.status}</span>
      </div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={pod.name}>{pod.name}</div>
      {[['Node', pod.nodeName], ['IP', pod.podIP]].map(([k, v]) => (
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '.3rem' }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.57rem', color: 'var(--text2)' }}>{k}</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.57rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>{v}</span>
        </div>
      ))}
      {isApp && (
        <button className="btn btn-danger" style={{ marginTop: '.3rem', padding: '.22rem .5rem', fontSize: '.6rem', width: '100%', justifyContent: 'center' }}
          disabled={deleting} onClick={() => onDelete(pod.namespace, pod.name)}>
          {deleting ? <><span className="spinner" /> 삭제 중</> : '✕ 삭제'}
        </button>
      )}
    </div>
  );
}

/* ── Probe Card ─────────────────────────────────────────── */
function ProbeCard({ title, failMode, endpoint, description, onFail, onPass, loading }) {
  return (
    <div style={{ background: 'var(--bg2)', border: `1px solid ${failMode ? 'rgba(239,68,68,.3)' : 'var(--border)'}`, borderRadius: '12px', padding: '1.1rem', transition: 'border-color .2s' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.6rem' }}>
        <div style={{ fontWeight: 700, fontSize: '.88rem' }}>{title}</div>
        <span className={`badge ${failMode ? 'badge-danger' : 'badge-success'}`}>{failMode ? 'FAIL MODE' : 'HEALTHY'}</span>
      </div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', color: 'var(--text2)', marginBottom: '.3rem' }}>{endpoint}</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: 'var(--text2)', lineHeight: 1.7, marginBottom: '.85rem', whiteSpace: 'pre-line' }}>{description}</div>
      <div style={{ display: 'flex', gap: '.5rem' }}>
        <button className="btn btn-danger" style={{ flex: 1, justifyContent: 'center' }} onClick={onFail} disabled={loading}>
          {loading ? <span className="spinner" /> : '⚡'} 실패 유발
        </button>
        <button className="btn btn-success" style={{ flex: 1, justifyContent: 'center' }} onClick={onPass} disabled={loading}>
          ✓ 정상 복구
        </button>
      </div>
    </div>
  );
}

/* ── Main ───────────────────────────────────────────────── */
export default function K8sFeatures() {
  const [hpa, setHpa]         = useState(null);
  const [pods, setPods]       = useState([]);
  const [nodes, setNodes]     = useState([]);
  const [loadRunning, setLoad]  = useState(false);
  const [probeStatus, setProbe] = useState({ livenessFailMode: false, readinessFailMode: false });
  const [result, setResult]   = useState({});
  const [loading, setLoading] = useState({});
  const [deletingPod, setDeleting] = useState(null);

  const setL = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setR = (k, v) => setResult(p => ({ ...p, [k]: v }));

  const refresh = useCallback(async () => {
    try {
      const [h, p, n, l, pr] = await Promise.all([getHpa(), getPods('app'), getNodes(), getLoadStatus(), getProbeStatus()]);
      setHpa(h.data); setPods(p.data); setNodes(n.data);
      setLoad(l.data.running); setProbe(pr.data);
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);

  const act = async (key, fn, msg) => {
    setL(key, true); setR(key, '');
    try {
      const res = await fn();
      setR(key, { ok: true, msg: res.data?.message || msg });
    } catch (e) { setR(key, { ok: false, msg: e.message }); }
    finally { setL(key, false); refresh(); }
  };

  const handleDelete = async (ns, name) => {
    setDeleting(name);
    try {
      const res = await deletePod(ns, name);
      setR('delete', { ok: true, msg: res.data?.message || `${name} 삭제됨. ReplicaSet이 새 Pod를 생성합니다.` });
    } catch (e) { setR('delete', { ok: false, msg: e.message }); }
    finally { setDeleting(null); setTimeout(refresh, 1500); }
  };

  const cpu = hpa?.currentCpuPercent || 0;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">K8s Features</div>
        <div className="page-desc">HPA · Probe · Self-Healing 직접 테스트 · 5초 자동 갱신</div>
      </div>

      {/* HPA */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">HPA — Horizontal Pod Autoscaler</div>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.4rem' }}>
            <CpuGauge percent={cpu} target={hpa?.targetCpuPercent || 60} />
            <div style={{ fontFamily: 'var(--mono)', fontSize: '.58rem', color: 'var(--text2)' }}>Target: {hpa?.targetCpuPercent || 60}%</div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '.75rem' }}>
              {[
                { label: 'CURRENT REPLICAS', value: hpa?.currentReplicas ?? '—' },
                { label: 'MIN REPLICAS', value: hpa?.minReplicas ?? 2 },
                { label: 'MAX REPLICAS', value: hpa?.maxReplicas ?? 10 },
              ].map(s => (
                <div key={s.label} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.85rem', textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '.54rem', color: 'var(--text2)', letterSpacing: '.1em', marginBottom: '.35rem' }}>{s.label}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent)' }}>{s.value}</div>
                </div>
              ))}
            </div>
            <ReplicaBar current={hpa?.currentReplicas || 0} max={hpa?.maxReplicas || 10} />
            <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="btn btn-danger" disabled={loadRunning || loading.load} onClick={() => act('load', startLoad, '부하 발생 시작')}>
                {loading.load ? <span className="spinner" /> : '↑'} 부하 발생
              </button>
              <button className="btn btn-success" disabled={!loadRunning || loading.stop} onClick={() => act('stop', stopLoad, '부하 중단')}>
                ■ 부하 중단
              </button>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: loadRunning ? 'var(--warning)' : 'var(--text2)' }}>
                {loadRunning ? '부하 발생 중 — CPU 임계치 초과 시 Scale Out' : `CPU ${hpa?.targetCpuPercent || 60}% 초과 시 자동 Scale Out`}
              </span>
            </div>
            {result.load && <div className={`result-box ${result.load.ok ? 'success' : 'error'}`}>{result.load.msg}</div>}
            {result.stop && <div className={`result-box ${result.stop.ok ? 'success' : 'error'}`}>{result.stop.msg}</div>}
          </div>
        </div>
      </div>

      {/* Probe Tests */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">PROBE TEST</div>
        <div className="grid-2" style={{ gap: '1rem' }}>
          <ProbeCard
            title="Liveness Probe"
            failMode={probeStatus.livenessFailMode}
            endpoint="GET /healthz  →  200 정상 / 500 실패"
            description={`실패 유발 시 K8s가 컨테이너를 재시작합니다.\ninitialDelay: 0s  period: 10s  failureThreshold: 3`}
            loading={loading.lf || loading.lp}
            onFail={() => act('lf', setLivenessFail)}
            onPass={() => act('lp', setLivenessPass)}
          />
          <ProbeCard
            title="Readiness Probe"
            failMode={probeStatus.readinessFailMode}
            endpoint="GET /readyz  →  200 정상 / 503 실패"
            description={`실패 유발 시 Endpoint에서 제거됩니다.\n트래픽이 차단되며 기존 Pod로 라우팅됩니다. period: 5s`}
            loading={loading.rf || loading.rp}
            onFail={() => act('rf', setReadinessFail)}
            onPass={() => act('rp', setReadinessPass)}
          />
        </div>
      </div>

      {/* Self Healing */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">SELF-HEALING — Pod 강제 삭제</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.7rem', color: 'var(--text2)', marginBottom: '.85rem', lineHeight: 1.7 }}>
          Pod를 삭제하면 ReplicaSet이 즉시 새 Pod를 생성합니다. 약 5~10초 후 새로운 Pod 이름이 나타납니다.
        </div>
        {result.delete && <div className={`result-box ${result.delete.ok ? 'success' : 'error'}`} style={{ marginBottom: '.75rem' }}>{result.delete.msg}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '.65rem' }}>
          {pods.map(pod => (
            <PodCard key={pod.name} pod={pod} onDelete={handleDelete} deleting={deletingPod === pod.name} />
          ))}
          {pods.length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.73rem', color: 'var(--text2)', padding: '1.5rem' }}>로딩 중...</div>
          )}
        </div>
      </div>

      {/* Node Status */}
      <div className="card">
        <div className="card-title">NODE STATUS</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '.65rem' }}>
          {nodes.map(node => {
            const ready = node.status === 'Ready';
            return (
              <div key={node.name} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '9px', padding: '.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.35rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '.78rem' }}>{node.name}</span>
                  <span className={`badge ${ready ? 'badge-success' : 'badge-danger'}`}>{node.status}</span>
                </div>
                <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap' }}>
                  {node.role && <span className="badge badge-info">{node.role}</span>}
                  {node.instanceType && <span style={{ fontFamily: 'var(--mono)', fontSize: '.57rem', color: 'var(--text2)' }}>{node.instanceType}</span>}
                </div>
              </div>
            );
          })}
          {nodes.length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.73rem', color: 'var(--text2)', padding: '1rem' }}>로딩 중...</div>
          )}
        </div>
      </div>
    </div>
  );
}
