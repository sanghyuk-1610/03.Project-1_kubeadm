import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getVisitors, getOrders, getHpa, getPods, getLoadStatus,
         getProbeStatus, getJenkinsStatus, getArgoCDStatus } from '../api';
import MockBadge from '../components/MockBadge';

function MetricCard({ label, value, sub, icon, delay = 0, onClick }) {
  return (
    <div className="card-hover" style={{ padding: '1.1rem', animationDelay: `${delay}s`, textAlign: 'center' }} onClick={onClick}>
      <div style={{ fontSize: '1.3rem', marginBottom: '.35rem' }}>{icon}</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '1.65rem', fontWeight: 800, color: 'var(--accent)', lineHeight: 1, marginBottom: '.25rem' }}>{value ?? '—'}</div>
      <div style={{ fontSize: '.68rem', fontWeight: 600, color: 'var(--text2)', letterSpacing: '.06em', textTransform: 'uppercase' }}>{label}</div>
      {sub && <div style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text3)', marginTop: '.15rem' }}>{sub}</div>}
    </div>
  );
}

function ServiceRow({ name, detail, ok }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '.55rem 0', borderBottom: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}>
        <span className="dot-pulse" style={{ width: '6px', height: '6px', borderRadius: '50%', background: ok ? 'var(--success)' : 'var(--danger)', display: 'inline-block', flexShrink: 0 }} />
        <div>
          <div style={{ fontSize: '.82rem', fontWeight: 600 }}>{name}</div>
          <div style={{ fontSize: '.65rem', color: 'var(--text2)', marginTop: '1px' }}>{detail}</div>
        </div>
      </div>
      <span className={`badge ${ok ? 'badge-success' : 'badge-danger'}`}>{ok ? 'ONLINE' : 'DOWN'}</span>
    </div>
  );
}

export default function Overview() {
  const navigate = useNavigate();
  const visitor  = JSON.parse(sessionStorage.getItem('visitor') || '{}');

  const [data, setData] = useState({
    visitors: [], orders: [], hpa: null, pods: [],
    loadRunning: false, probes: {}, jenkins: null, argocd: null,
  });

  const refresh = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        getVisitors(), getOrders(), getHpa(), getPods('app'),
        getLoadStatus(), getProbeStatus(), getJenkinsStatus(), getArgoCDStatus(),
      ]);
      setData({
        visitors:    results[0].status === 'fulfilled' ? results[0].value.data : [],
        orders:      results[1].status === 'fulfilled' ? (results[1].value.data.orders || []) : [],
        hpa:         results[2].status === 'fulfilled' ? results[2].value.data : null,
        pods:        results[3].status === 'fulfilled' ? results[3].value.data : [],
        loadRunning: results[4].status === 'fulfilled' ? results[4].value.data.running : false,
        probes:      results[5].status === 'fulfilled' ? results[5].value.data : {},
        jenkins:     results[6].status === 'fulfilled' ? results[6].value.data : null,
        argocd:      results[7].status === 'fulfilled' ? results[7].value.data : null,
      });
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 10000); return () => clearInterval(t); }, [refresh]);

  const { visitors, orders, hpa, pods, loadRunning, probes, jenkins, argocd } = data;
  const runningPods = pods.filter(p => p.status === 'Running').length;
  const syncOk   = argocd?.syncStatus === 'Synced';
  const healthOk = argocd?.healthStatus === 'Healthy';
  const buildOk  = jenkins?.result === 'SUCCESS';
  const cpu      = hpa?.currentCpuPercent || 0;

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div className="page-title">System Overview</div>
            <div className="page-desc">Infrastructure Live Demo Dashboard · hyuk-1610.com · 10초 자동 갱신</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--accent)' }}>{visitor.name}</div>
            <div style={{ fontSize: '.68rem', color: 'var(--text2)' }}>{visitor.purpose}</div>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.25rem' }}>
        <MetricCard icon="👤" label="Total Visitors" value={visitors.length} sub="MySQL · visitors" delay={0} onClick={() => navigate('/app/data')} />
        <MetricCard icon="📦" label="Total Orders" value={orders.length} sub="MySQL · orders" delay={.06} onClick={() => navigate('/app/data')} />
        <MetricCard icon="◎" label="Running Pods" value={runningPods} sub={`/ ${pods.length} total`} delay={.12} onClick={() => navigate('/app/k8s')} />
        <MetricCard icon="⚡" label="HPA Replicas" value={hpa?.currentReplicas ?? '—'} sub={`CPU ${cpu}% · Target ${hpa?.targetCpuPercent || 60}%`} delay={.18} onClick={() => navigate('/app/k8s')} />
      </div>

      {/* Service Health + CI/CD */}
      <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
        <div className="card">
          <div className="card-title">SERVICE HEALTH</div>
          <ServiceRow name="Frontend" detail="React + Nginx · NodePort 30080 · Replicas: 2" ok={true} />
          <ServiceRow name="Backend API" detail="Spring Boot · NodePort 30081 · HPA: 2~10 Pods" ok={true} />
          <ServiceRow name="MySQL 8.0" detail="StatefulSet · Headless Service · EBS 20Gi" ok={true} />
          <ServiceRow name="Redis 7" detail="StatefulSet · Headless Service · EBS 5Gi" ok={true} />
          <ServiceRow name="HPA" detail={loadRunning ? `부하 발생 중 · CPU ${cpu}%` : `대기 중 · ${hpa?.currentReplicas || 2} replicas`} ok={true} />
          <ServiceRow name="Liveness Probe" detail={probes.livenessFailMode ? 'FAIL MODE — /healthz → 500' : '/healthz → 200 OK'} ok={!probes.livenessFailMode} />
          <ServiceRow name="Readiness Probe" detail={probes.readinessFailMode ? 'FAIL MODE — /readyz → 503' : '/readyz → 200 OK'} ok={!probes.readinessFailMode} />
        </div>

        <div className="card">
          <div className="card-title">CI/CD STATUS<MockBadge data={jenkins} /><MockBadge data={argocd} /></div>

          {/* Jenkins */}
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.6rem' }}>
              <div style={{ fontWeight: 700, fontSize: '.88rem' }}>Jenkins CI</div>
              {jenkins && <span className={`badge ${buildOk ? 'badge-success' : 'badge-danger'}`}>{jenkins.result}</span>}
            </div>
            {jenkins ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
                {[
                  ['빌드 번호', `#${jenkins.number}`],
                  ['소요시간', jenkins.duration],
                  ['URL', 'jenkins.hyuk-1610.com'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem' }}>
                    <span style={{ color: 'var(--text2)' }}>{k}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text)' }}>{v}</span>
                  </div>
                ))}
              </div>
            ) : <div style={{ fontSize: '.72rem', color: 'var(--text2)' }}>로딩 중...</div>}
          </div>

          <div className="divider" />

          {/* ArgoCD */}
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.6rem' }}>
              <div style={{ fontWeight: 700, fontSize: '.88rem' }}>ArgoCD CD</div>
              {argocd && <div style={{ display: 'flex', gap: '.3rem' }}>
                <span className={`badge ${syncOk ? 'badge-success' : 'badge-warning'}`}>{argocd.syncStatus}</span>
                <span className={`badge ${healthOk ? 'badge-success' : 'badge-warning'}`}>{argocd.healthStatus}</span>
              </div>}
            </div>
            {argocd ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
                {[
                  ['Application', argocd.name],
                  ['Revision', argocd.revision?.substring(0, 8)],
                  ['URL', 'argocd.hyuk-1610.com'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem' }}>
                    <span style={{ color: 'var(--text2)' }}>{k}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text)' }}>{v}</span>
                  </div>
                ))}
              </div>
            ) : <div style={{ fontSize: '.72rem', color: 'var(--text2)' }}>로딩 중...</div>}
          </div>

          <div className="divider" />

          {/* Pipeline mini */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {['Git', 'Jenkins', 'ECR', 'ArgoCD', 'K8s'].map((step, i) => (
              <React.Fragment key={step}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.25rem' }}>
                  <div style={{ width: '9px', height: '9px', borderRadius: '50%', background: i <= 2 ? (buildOk ? 'var(--success)' : 'var(--border2)') : (syncOk ? 'var(--success)' : 'var(--warning)'), transition: 'background .3s' }} />
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.55rem', color: 'var(--text2)' }}>{step}</span>
                </div>
                {i < 4 && <div style={{ flex: 1, height: '1px', background: i <= 1 ? (buildOk ? 'var(--success)' : 'var(--border)') : (syncOk ? 'var(--success)' : 'var(--border)'), marginBottom: '14px', transition: 'background .3s' }} />}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Pods + Visitors */}
      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div className="card-title" style={{ marginBottom: 0 }}>POD STATUS (app namespace)<MockBadge data={pods} /></div>
            <button className="btn btn-ghost" style={{ padding: '.2rem .55rem', fontSize: '.65rem' }} onClick={() => navigate('/app/k8s')}>상세 →</button>
          </div>
          {pods.length === 0
            ? <div style={{ fontSize: '.75rem', color: 'var(--text2)', padding: '.5rem 0' }}>로딩 중...</div>
            : pods.map(pod => {
              const running = pod.status === 'Running';
              return (
                <div key={pod.name} style={{ display: 'flex', alignItems: 'center', gap: '.55rem', padding: '.4rem 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: running ? 'var(--success)' : 'var(--warning)', flexShrink: 0 }} />
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pod.name}</span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text3)', flexShrink: 0 }}>{pod.nodeName}</span>
                  <span className={`badge ${running ? 'badge-success' : 'badge-warning'}`}>{pod.status}</span>
                </div>
              );
            })
          }
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div className="card-title" style={{ marginBottom: 0 }}>RECENT VISITORS</div>
            <button className="btn btn-ghost" style={{ padding: '.2rem .55rem', fontSize: '.65rem' }} onClick={() => navigate('/app/data')}>전체 →</button>
          </div>
          <table className="data-table">
            <thead><tr><th>이름</th><th>방문 목적</th><th>방문 시각</th></tr></thead>
            <tbody>
              {visitors.slice().reverse().slice(0, 6).map(v => (
                <tr key={v.id}>
                  <td style={{ fontWeight: 600 }}>{v.name}</td>
                  <td style={{ color: 'var(--text2)' }}>{v.purpose}</td>
                  <td className="mono" style={{ fontSize: '.68rem', color: 'var(--text2)' }}>
                    {v.visitedAt?.substring(0, 16).replace('T', ' ')}
                  </td>
                </tr>
              ))}
              {visitors.length === 0 && (
                <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text2)', padding: '1rem', fontSize: '.75rem' }}>방문자 없음</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Nav */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginTop: '1.25rem' }}>
        {[
          { path: '/app/architecture', icon: '◈', label: 'Architecture',   desc: 'AWS Infra · K8s Cluster · App · CI/CD 구조도' },
          { path: '/app/k8s',          icon: '◎', label: 'K8s Features',   desc: 'HPA 부하 테스트 · Probe 실패 유발 · Self-Healing' },
          { path: '/app/data',         icon: '⬙', label: 'Data Layer',     desc: 'MySQL Write/Read · Redis Cache Hit/Miss 비교' },
          { path: '/app/cicd',         icon: '⟳', label: 'CI/CD Pipeline', desc: 'Jenkins 빌드 트리거 · ArgoCD Sync 트리거' },
        ].map(({ path, icon, label, desc }, i) => (
          <div key={path} className="card-hover" style={{ padding: '1.1rem', animationDelay: `${i * .06}s` }} onClick={() => navigate(path)}>
            <div style={{ fontSize: '1.3rem', color: 'var(--accent)', marginBottom: '.5rem', opacity: .8 }}>{icon}</div>
            <div style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '.3rem' }}>{label}</div>
            <div style={{ fontSize: '.68rem', color: 'var(--text2)', lineHeight: 1.6 }}>{desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
