import React, { useState, useEffect, useCallback } from 'react';
import { getJenkinsStatus, triggerJenkins, getArgoCDStatus, triggerArgoCD, getDeployments } from '../api';
import MockBadge from '../components/MockBadge';

/* ── Pipeline Steps Config ───────────────────────────────── */
const PIPELINE = [
  { id: 'git',     label: 'Git Push',      icon: '🐙', desc: 'Code → GitHub' },
  { id: 'jenkins', label: 'Jenkins CI',    icon: '⚙',  desc: 'Kaniko Build' },
  { id: 'ecr',     label: 'ECR Push',      icon: '🐳', desc: 'image:{SHA}' },
  { id: 'config',  label: 'Config Repo',   icon: '📄', desc: 'image tag update' },
  { id: 'argocd',  label: 'ArgoCD Sync',   icon: '⟳',  desc: 'GitOps Deploy' },
  { id: 'k8s',     label: 'K8s Deploy',    icon: '☸',  desc: 'Rolling Update' },
];

/* ── Build Status Row ───────────────────────────────────── */
function BuildStatus({ label, value, color, mono = true }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '.45rem 0', borderBottom: '1px solid var(--border)' }}>
      <span style={{ color: 'var(--text2)', fontSize: '.8rem' }}>{label}</span>
      <span style={{ fontFamily: mono ? 'var(--mono)' : 'var(--sans)', fontSize: '.82rem', color }}>{value}</span>
    </div>
  );
}

/* ── Pipeline Node ──────────────────────────────────────── */
function PipeNode({ step, status }) {
  const borderColor = {
    done:   'rgba(22,163,74,.4)',
    fail:   'rgba(220,38,38,.4)',
    active: 'rgba(217,119,6,.4)',
    idle:   'var(--border)',
  };
  const textColor = {
    done:   'var(--success)',
    fail:   'var(--danger)',
    active: 'var(--warning)',
    idle:   'var(--text2)',
  };
  const bc = borderColor[status] || borderColor.idle;
  const tc = textColor[status] || textColor.idle;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.4rem', minWidth: '72px' }}>
      <div style={{
        width: '48px', height: '48px', borderRadius: '12px',
        background: 'var(--bg2)', border: `1.5px solid ${bc}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '1.3rem', transition: 'all .3s',
        animation: status === 'active' ? 'pulse 1s ease infinite' : 'none',
      }}>
        {step.icon}
      </div>
      <div style={{ fontSize: '.65rem', fontWeight: 700, color: tc, textAlign: 'center' }}>{step.label}</div>
      <div style={{ fontSize: '.55rem', color: 'var(--text3)', textAlign: 'center' }}>{step.desc}</div>
    </div>
  );
}

/* ── Connector ──────────────────────────────────────────── */
function Connector({ filled }) {
  return (
    <div style={{
      flex: 1, height: '2px', marginBottom: '38px', minWidth: '16px',
      background: filled ? 'var(--success)' : 'var(--border)',
      transition: 'background .4s ease',
    }} />
  );
}

/* ── Jenkins Stages ─────────────────────────────────────── */
const JENKINS_STAGES = [
  { name: 'Checkout', icon: '📥' },
  { name: 'Build & Push Frontend', icon: '🏗' },
  { name: 'Build & Push Backend', icon: '🏗' },
  { name: 'Update Config Repo', icon: '📄' },
];

/* ── Main ───────────────────────────────────────────────── */
export default function CiCd() {
  const [jenkins, setJenkins] = useState(null);
  const [argocd,  setArgocd]  = useState(null);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState({});

  const setL = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setR = (k, v) => setResults(p => ({ ...p, [k]: v }));

  const [deployments, setDeployments] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const [j, a, d] = await Promise.all([getJenkinsStatus(), getArgoCDStatus(), getDeployments()]);
      setJenkins(j.data); setArgocd(a.data); setDeployments(d.data);
    } catch {}
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 10000); return () => clearInterval(t); }, [refresh]);

  const act = async (key, fn) => {
    setL(key, true); setR(key, null);
    try {
      const res = await fn();
      // 백엔드가 200 + {error} 로 내려주는 경우도 실패로 처리
      if (res.data?.error) setR(key, { ok: false, msg: res.data.error });
      else setR(key, { ok: true, msg: res.data?.message ?? '요청 완료' });
    } catch (e) {
      setR(key, { ok: false, msg: e.response?.data?.error ?? e.message });
    }
    finally { setL(key, false); refresh(); }
  };

  const buildOk  = jenkins?.result === 'SUCCESS';
  const building = jenkins?.result === 'RUNNING';
  const syncOk   = argocd?.syncStatus === 'Synced';
  const healthOk = argocd?.healthStatus === 'Healthy';

  const stepStatus = [
    jenkins ? 'done' : 'idle',
    jenkins ? (buildOk ? 'done' : 'fail') : 'idle',
    jenkins ? (buildOk ? 'done' : 'idle') : 'idle',
    jenkins ? (buildOk ? 'done' : 'idle') : 'idle',
    argocd  ? (syncOk ? 'done' : 'active') : 'idle',
    argocd  ? (healthOk ? 'done' : 'active') : 'idle',
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">CI/CD Pipeline</div>
        <div className="page-desc">Jenkins · ArgoCD · GitOps 파이프라인 상태 및 트리거 · 10초 자동 갱신</div>
      </div>

      {/* Pipeline Visual */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">PIPELINE FLOW</div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.4rem', padding: '.5rem 0' }}>
          {PIPELINE.map((step, i) => (
            <React.Fragment key={step.id}>
              <PipeNode step={step} status={stepStatus[i]} />
              {i < PIPELINE.length - 1 && <Connector filled={stepStatus[i] === 'done'} />}
            </React.Fragment>
          ))}
        </div>
        <div style={{ marginTop: '.75rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {[
            { dot: 'var(--success)', label: 'DONE' },
            { dot: 'var(--warning)', label: 'IN PROGRESS' },
            { dot: 'var(--danger)',  label: 'FAILED' },
            { dot: 'var(--text3)',   label: 'IDLE' },
          ].map(l => (
            <span key={l.label} style={{ fontSize: '.65rem', color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: '.3rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: l.dot, display: 'inline-block', flexShrink: 0 }} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      <div className="grid-2">
        {/* Jenkins */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
            <div className="card-title" style={{ marginBottom: 0 }}>JENKINS CI<MockBadge data={jenkins} /></div>
            {jenkins && <span className={`badge ${buildOk ? 'badge-success' : building ? 'badge-warning' : 'badge-danger'}`}>{jenkins.result}</span>}
          </div>

          {jenkins ? (
            <div style={{ marginBottom: '.75rem' }}>
              <BuildStatus label="빌드 번호" value={`#${jenkins.number}`} color="var(--accent)" />
              <BuildStatus label="결과" value={jenkins.result} color={buildOk ? 'var(--success)' : 'var(--danger)'} />
              <BuildStatus label="소요시간" value={jenkins.duration} color="var(--text)" />
              <BuildStatus label="Jenkins URL" value="jenkins.hyuk-1610.com ↗" color="var(--accent)" />
            </div>
          ) : (
            <div style={{ fontSize: '.73rem', color: 'var(--text2)', marginBottom: '.75rem', padding: '.75rem 0' }}>Jenkins 데이터 로딩 중...</div>
          )}

          {/* Jenkins Stages visual */}
          <div style={{ marginBottom: '.75rem' }}>
            <div style={{ fontSize: '.62rem', fontWeight: 700, color: 'var(--text3)', letterSpacing: '.08em', marginBottom: '.5rem' }}>PIPELINE STAGES</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.3rem' }}>
              {JENKINS_STAGES.map((stage) => (
                <div key={stage.name} style={{
                  display: 'flex', alignItems: 'center', gap: '.3rem',
                  background: 'var(--bg2)',
                  border: `1px solid ${buildOk ? 'rgba(22,163,74,.3)' : 'var(--border)'}`,
                  borderRadius: '6px', padding: '.3rem .55rem',
                  transition: 'all .3s',
                }}>
                  <span style={{ fontSize: '.85rem' }}>{stage.icon}</span>
                  <span style={{ fontSize: '.65rem', color: buildOk ? 'var(--text)' : 'var(--text2)', fontWeight: 500 }}>{stage.name}</span>
                  {buildOk && <span style={{ color: 'var(--success)', fontSize: '.75rem', fontWeight: 700 }}>✓</span>}
                </div>
              ))}
            </div>
          </div>

          <div className="divider" />

          <button className="btn btn-primary" disabled={loading.jenkins}
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => act('jenkins', triggerJenkins)}>
            {loading.jenkins ? <><span className="spinner" /> 빌드 중...</> : '▶ 빌드 트리거'}
          </button>
          {results.jenkins && (
            <div className={`result-box ${results.jenkins.ok ? 'success' : 'error'}`}>{results.jenkins.msg}</div>
          )}
        </div>

        {/* ArgoCD */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
            <div className="card-title" style={{ marginBottom: 0 }}>ARGOCD CD<MockBadge data={argocd} /></div>
            {argocd && (
              <div style={{ display: 'flex', gap: '.4rem' }}>
                <span className={`badge ${syncOk ? 'badge-success' : 'badge-warning'}`}>{argocd.syncStatus}</span>
                <span className={`badge ${healthOk ? 'badge-success' : 'badge-warning'}`}>{argocd.healthStatus}</span>
              </div>
            )}
          </div>

          {argocd ? (
            <div style={{ marginBottom: '.75rem' }}>
              <BuildStatus label="애플리케이션" value={argocd.name} color="var(--text)" />
              <BuildStatus label="Sync 상태" value={argocd.syncStatus} color={syncOk ? 'var(--success)' : 'var(--warning)'} />
              <BuildStatus label="Health 상태" value={argocd.healthStatus} color={healthOk ? 'var(--success)' : 'var(--warning)'} />
              <BuildStatus label="Revision" value={argocd.revision} color="var(--accent)" />
              <BuildStatus label="ArgoCD URL" value="argocd.hyuk-1610.com ↗" color="var(--accent)" />
            </div>
          ) : (
            <div style={{ fontSize: '.73rem', color: 'var(--text2)', marginBottom: '.75rem', padding: '.75rem 0' }}>ArgoCD 데이터 로딩 중...</div>
          )}

          {/* Sync status visual */}
          <div style={{ background: 'var(--bg2)', borderRadius: '10px', padding: '.85rem', marginBottom: '.75rem' }}>
            <div style={{ fontSize: '.62rem', fontWeight: 700, color: 'var(--text3)', letterSpacing: '.08em', marginBottom: '.6rem' }}>GITOPS STATUS</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
              {[
                { label: 'Config Repo 감시', ok: true },
                { label: 'Kustomize (overlays/prod)', ok: true },
                { label: 'Sync 상태', ok: syncOk },
                { label: 'Cluster Health', ok: healthOk },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.ok ? 'var(--success)' : 'var(--warning)', display: 'inline-block', flexShrink: 0 }} />
                  <span style={{ fontSize: '.72rem', color: item.ok ? 'var(--text)' : 'var(--text2)', fontWeight: item.ok ? 600 : 400 }}>{item.label}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--mono)', fontSize: '.6rem', color: item.ok ? 'var(--success)' : 'var(--warning)', fontWeight: 700 }}>
                    {item.ok ? 'OK' : 'PENDING'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button className="btn btn-primary" disabled={loading.argocd}
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => act('argocd', triggerArgoCD)}>
            {loading.argocd ? <><span className="spinner" /> Sync 중...</> : '⟳ Sync 트리거'}
          </button>
          {results.argocd && (
            <div className={`result-box ${results.argocd.ok ? 'success' : 'error'}`}>{results.argocd.msg}</div>
          )}
        </div>
      </div>

      {/* 배포 버전 비교 (Git SHA) */}
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title">DEPLOYED VERSION — Git SHA 비교<MockBadge data={deployments} /></div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', color: 'var(--text2)', marginBottom: '.75rem', lineHeight: 1.7 }}>
          클러스터에 실제 배포된 이미지 태그와 ArgoCD가 추적 중인 Git Revision을 비교합니다. 일치하면 GitOps 상태가 최신입니다.
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr><th>DEPLOYMENT</th><th>배포된 IMAGE TAG</th><th>ARGOCD REVISION</th><th>READY</th><th>상태</th></tr>
            </thead>
            <tbody>
              {deployments.map(dep => {
                const argoRev = (argocd?.revision || '').substring(0, 7);
                const matched = argoRev && dep.imageTag.startsWith(argoRev);
                return (
                  <tr key={dep.name}>
                    <td style={{ fontWeight: 600 }}>{dep.name}</td>
                    <td className="mono" style={{ color: 'var(--accent)' }}>{dep.imageTag}</td>
                    <td className="mono">{argoRev || '—'}</td>
                    <td className="mono">{dep.ready}/{dep.desired}</td>
                    <td>
                      {dep.rollingUpdate
                        ? <span className="badge badge-warning">ROLLING UPDATE</span>
                        : matched
                          ? <span className="badge badge-success">IN SYNC</span>
                          : <span className="badge badge-info">DEPLOYED</span>}
                    </td>
                  </tr>
                );
              })}
              {deployments.length === 0 && (
                <tr><td colSpan="5" style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.7rem', color: 'var(--text2)', padding: '1rem' }}>로딩 중...</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pipeline Config Reference */}
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title">PIPELINE CONFIGURATION</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--text2)', marginBottom: '.5rem', letterSpacing: '.06em' }}>JENKINS (Jenkinsfile)</div>
            <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '.85rem', fontFamily: 'var(--mono)', fontSize: '.65rem', color: '#e2e8f0', lineHeight: 1.8 }}>
              <div><span style={{ color: '#93c5fd' }}>stage</span>(<span style={{ color: '#a5f3fc' }}>'Checkout'</span>) {'{'}</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>checkout scm</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>IMAGE_TAG = git rev-parse --short HEAD</div>
              <div>{'}'}</div>
              <div><span style={{ color: '#93c5fd' }}>stage</span>(<span style={{ color: '#a5f3fc' }}>'Build &amp; Push Frontend'</span>) {'{'}</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>agent: kaniko-agent Pod</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>/kaniko/executor → frontend:{'{'}GIT_SHA{'}'}</div>
              <div>{'}'}</div>
              <div><span style={{ color: '#93c5fd' }}>stage</span>(<span style={{ color: '#a5f3fc' }}>'Build &amp; Push Backend'</span>) {'{'}</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>agent: kaniko-agent Pod</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>/kaniko/executor → backend:{'{'}GIT_SHA{'}'}</div>
              <div>{'}'}</div>
              <div><span style={{ color: '#93c5fd' }}>stage</span>(<span style={{ color: '#a5f3fc' }}>'Update Config Repo'</span>) {'{'}</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>sed -i 's|backend:.*|backend:{'{'}TAG{'}'}|'</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>git commit &amp;&amp; git push</div>
              <div>{'}'}</div>
            </div>
          </div>
          <div>
            <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--text2)', marginBottom: '.5rem', letterSpacing: '.06em' }}>ARGOCD APPLICATION</div>
            <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '.85rem', fontFamily: 'var(--mono)', fontSize: '.65rem', color: '#e2e8f0', lineHeight: 1.8 }}>
              <div><span style={{ color: '#86efac' }}>source</span>:</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>repoURL: github.com/sanghyuk-1610/03.Project-1_kubeadm</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>targetRevision: main</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>path: config-repo/overlays/prod</div>
              <div><span style={{ color: '#86efac' }}>syncPolicy</span>:</div>
              <div style={{ paddingLeft: '1rem', color: '#94a3b8' }}>automated:</div>
              <div style={{ paddingLeft: '2rem', color: '#94a3b8' }}>prune: true</div>
              <div style={{ paddingLeft: '2rem', color: '#94a3b8' }}>selfHeal: true</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
