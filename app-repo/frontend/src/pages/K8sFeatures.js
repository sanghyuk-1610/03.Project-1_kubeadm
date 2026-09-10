import React, { useState, useEffect, useCallback, useRef } from 'react';
import MockBadge from '../components/MockBadge';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
         ReferenceLine, ResponsiveContainer } from 'recharts';
import { getHpa, getPods, getNodes, startLoad, stopLoad, getLoadStatus,
         setLivenessFail, setLivenessPass, setReadinessFail,
         setReadinessPass, getProbeStatus, deletePod,
         getDeployments, getEvents, getPodMetrics, getWhoami } from '../api';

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

/* ── Deployment Row (배포 버전 / Rolling Update) ─────────── */
function DeploymentRow({ dep }) {
  const rolling = dep.rollingUpdate;
  return (
    <div style={{ background: 'var(--bg2)', border: `1px solid ${rolling ? 'rgba(217,119,6,.4)' : 'var(--border)'}`, borderRadius: '10px', padding: '.85rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
      <div style={{ minWidth: '90px' }}>
        <div style={{ fontWeight: 700, fontSize: '.82rem' }}>{dep.name}</div>
        <span className={`badge ${rolling ? 'badge-warning' : 'badge-success'}`} style={{ marginTop: '.25rem' }}>
          {rolling ? 'ROLLING UPDATE' : 'STABLE'}
        </span>
      </div>
      <div style={{ flex: 1, minWidth: '180px' }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.57rem', color: 'var(--text2)', marginBottom: '.2rem' }}>IMAGE TAG (Git SHA)</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', fontWeight: 600, color: 'var(--accent)' }}>{dep.imageTag}</div>
      </div>
      {[['READY', `${dep.ready}/${dep.desired}`], ['UPDATED', dep.updated], ['AVAILABLE', dep.available]].map(([k, v]) => (
        <div key={k} style={{ textAlign: 'center', minWidth: '60px' }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: '.54rem', color: 'var(--text2)', letterSpacing: '.08em' }}>{k}</div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: '1rem', fontWeight: 800 }}>{v}</div>
        </div>
      ))}
      {rolling && <span className="spinner" />}
    </div>
  );
}

/* ── Metric Bar (Pod 리소스 사용량) ──────────────────────── */
function MetricBar({ label, value, max, unit, color }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.55rem', color: 'var(--text2)', width: '30px' }}>{label}</span>
      <div style={{ flex: 1, height: '6px', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '3px', transition: 'width .5s ease' }} />
      </div>
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.58rem', width: '58px', textAlign: 'right' }}>{value}{unit}</span>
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
  const [deployments, setDeployments] = useState([]);
  const [events, setEvents]   = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [cpuHistory, setCpuHistory] = useState([]);
  const [lbStats, setLbStats] = useState(null);
  const lbRunning = useRef(false);

  const setL = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setR = (k, v) => setResult(p => ({ ...p, [k]: v }));

  const refresh = useCallback(async () => {
    try {
      const [h, p, n, l, pr, d, ev, mt] = await Promise.all([
        getHpa(), getPods('app'), getNodes(), getLoadStatus(), getProbeStatus(),
        getDeployments(), getEvents(15), getPodMetrics(),
      ]);
      setHpa(h.data); setPods(p.data); setNodes(n.data);
      setLoad(l.data.running); setProbe(pr.data);
      setDeployments(d.data); setEvents(ev.data); setMetrics(mt.data);
      const now = new Date();
      const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setCpuHistory(prev => [...prev.slice(-35), { time: t, cpu: h.data.currentCpuPercent || 0, replicas: h.data.currentReplicas || 0 }]);
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);

  // 로드밸런싱 데모 — /api/whoami 12회 호출 → Pod별 분배 집계
  const runLbTest = async () => {
    if (lbRunning.current) return;
    lbRunning.current = true;
    setL('lb', true);
    const counts = {};
    let total = 0;
    try {
      for (let i = 0; i < 12; i++) {
        const res = await getWhoami();
        const pod = res.data.podName || 'unknown';
        counts[pod] = (counts[pod] || 0) + 1;
        total++;
        setLbStats({ counts: { ...counts }, total });
      }
    } catch (e) { setR('lb', { ok: false, msg: e.message }); }
    finally { setL('lb', false); lbRunning.current = false; }
  };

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
        <div className="card-title">HPA — Horizontal Pod Autoscaler<MockBadge data={hpa} /></div>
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

        {/* CPU 실시간 추이 차트 */}
        {cpuHistory.length > 1 && (
          <div style={{ marginTop: '1rem' }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '.58rem', color: 'var(--text2)', letterSpacing: '.08em', marginBottom: '.4rem' }}>
              CPU UTILIZATION — LIVE (5s interval · 최근 3분)
            </div>
            <ResponsiveContainer width="100%" height={150}>
              <AreaChart data={cpuHistory} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="time" tick={{ fontSize: 9, fontFamily: 'var(--mono)', fill: 'var(--text2)' }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fontFamily: 'var(--mono)', fill: 'var(--text2)' }} />
                <Tooltip contentStyle={{ fontSize: 11, fontFamily: 'var(--mono)', borderRadius: 8, border: '1px solid var(--border)' }} />
                <ReferenceLine y={hpa?.targetCpuPercent || 60} stroke="var(--danger)" strokeDasharray="4 4"
                  label={{ value: `target ${hpa?.targetCpuPercent || 60}%`, fontSize: 9, fill: 'var(--danger)', position: 'insideTopRight' }} />
                <Area type="monotone" dataKey="cpu" stroke="var(--accent)" strokeWidth={2} fill="url(#cpuGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 배포 버전 / Rolling Update */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">DEPLOYMENT VERSION — Rolling Update 상태<MockBadge data={deployments} /></div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: 'var(--text2)', marginBottom: '.75rem', lineHeight: 1.7 }}>
          현재 배포된 이미지 태그(Git SHA)와 Rolling Update 진행 상태입니다. Jenkins 빌드 후 ArgoCD Sync 시 태그가 변경됩니다.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
          {deployments.map(dep => <DeploymentRow key={dep.name} dep={dep} />)}
          {deployments.length === 0 && (
            <div style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.73rem', color: 'var(--text2)', padding: '1rem' }}>로딩 중...</div>
          )}
        </div>
      </div>

      {/* 로드밸런싱 테스트 */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">LOAD BALANCING — 요청 분배 확인</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: 'var(--text2)', marginBottom: '.75rem', lineHeight: 1.7 }}>
          <code>/api/whoami</code>를 12회 호출해 어떤 Backend Pod가 요청을 처리했는지 집계합니다. Service가 여러 Replica로 트래픽을 분산하는 것을 확인할 수 있습니다.
        </div>
        <button className="btn btn-primary" disabled={loading.lb} onClick={runLbTest}>
          {loading.lb ? <><span className="spinner" /> 요청 전송 중 ({lbStats?.total || 0}/12)</> : '⇄ 12회 요청 전송'}
        </button>
        {result.lb && !result.lb.ok && <div className="result-box error" style={{ marginTop: '.6rem' }}>{result.lb.msg}</div>}
        {lbStats && (
          <div style={{ marginTop: '.85rem', display: 'flex', flexDirection: 'column', gap: '.45rem' }}>
            {Object.entries(lbStats.counts).map(([pod, cnt]) => (
              <div key={pod} style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', width: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={pod}>{pod}</span>
                <div style={{ flex: 1, height: '14px', background: 'var(--border)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${(cnt / lbStats.total) * 100}%`, height: '100%', background: 'var(--accent)', borderRadius: '4px', transition: 'width .3s ease' }} />
                </div>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.66rem', fontWeight: 700, width: '70px', textAlign: 'right' }}>{cnt}회 ({Math.round((cnt / lbStats.total) * 100)}%)</span>
              </div>
            ))}
          </div>
        )}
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
        <div className="card-title">SELF-HEALING — Pod 강제 삭제<MockBadge data={pods} /></div>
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

      {/* Pod 리소스 사용량 (metrics-server) */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">POD RESOURCE USAGE — metrics-server<MockBadge data={metrics} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '.65rem' }}>
          {metrics.map(m => (
            <div key={m.podName} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '9px', padding: '.7rem', display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.62rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={m.podName}>{m.podName}</div>
              <MetricBar label="CPU" value={m.cpuMilli} max={500} unit="m" color="var(--accent)" />
              <MetricBar label="MEM" value={m.memoryMi} max={1024} unit="Mi" color="var(--success)" />
            </div>
          ))}
          {metrics.length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.73rem', color: 'var(--text2)', padding: '1rem' }}>로딩 중...</div>
          )}
        </div>
      </div>

      {/* K8s Events */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">K8S EVENTS — app namespace<MockBadge data={events} /></div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: 'var(--text2)', marginBottom: '.6rem', lineHeight: 1.7 }}>
          Probe 실패·Pod 삭제 테스트 후 여기서 K8s가 수행한 동작(Killing → Scheduled → Started)을 확인하세요.
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr><th>TYPE</th><th>REASON</th><th>OBJECT</th><th>MESSAGE</th></tr>
            </thead>
            <tbody>
              {events.map((ev, i) => (
                <tr key={i}>
                  <td><span className={`badge ${ev.type === 'Warning' ? 'badge-warning' : 'badge-info'}`}>{ev.type}</span></td>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', fontWeight: 600 }}>{ev.reason}</td>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text2)' }}>{ev.object}</td>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: '.6rem' }}>{ev.message}</td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr><td colSpan="4" style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.7rem', color: 'var(--text2)', padding: '1rem' }}>이벤트 없음</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Node Status */}
      <div className="card">
        <div className="card-title">NODE STATUS<MockBadge data={nodes} /></div>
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
