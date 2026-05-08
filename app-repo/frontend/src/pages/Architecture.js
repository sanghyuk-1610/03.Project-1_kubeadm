import React, { useState } from 'react';

const INFRA = [
  { id: 'alb',     label: 'ALB',          icon: '⚖',  color: '#ff9500', desc: 'Application Load Balancer (Internet-facing)\nHTTPS 443 → 경로/Host 기반 라우팅\nWeb(30080) / API(30081) / Jenkins / ArgoCD / Grafana / Kibana' },
  { id: 'bastion', label: 'Bastion Host', icon: '🛡',  color: '#0af',    desc: 'Public Subnet / t3.micro\n관리자 IP에서만 SSH 접근 허용\nMaster/Worker Node로의 SSH ProxyJump 경유지' },
  { id: 'master',  label: 'K8s Master',  icon: '◉',   color: '#0066ff', desc: 'Private Subnet / t3.large\nControl Plane: API Server, etcd, Controller Manager, Scheduler\nkubeadm init으로 구성' },
  { id: 'worker',  label: 'Worker × 3',  icon: '◎',   color: '#00d4ff', desc: 'Private Subnet / t3.large × 3 (AZ 분산)\nFrontend, Backend, MySQL, Redis Pod 실행\nTopology Spread로 AZ별 균등 분산' },
  { id: 'mgmt',    label: 'Mgmt Node',   icon: '⬡',   color: '#a855f7', desc: 'Private Subnet / t3.large\nTaint: role=mgmt:NoSchedule\nJenkins, ArgoCD Pod 전용 노드' },
  { id: 'nat',     label: 'NAT GW × 3', icon: '⇄',   color: '#34d399', desc: 'Public Subnet / AZ당 1개\nPrivate Subnet → 인터넷 아웃바운드\nAZ 장애 격리를 위해 분리 구성' },
];

const K8S = [
  { id: 'frontend', label: 'Frontend',    icon: '◧', color: '#00d4ff', desc: 'React + Nginx Container\nDeployment Replicas: 2\nNodePort 30080 → ALB TG-Web' },
  { id: 'backend',  label: 'Backend API', icon: '◨', color: '#0066ff', desc: 'Spring Boot (Java 17)\nDeployment Replicas: 2\nHPA: CPU 60% → maxReplicas 10\nNodePort 30081 → ALB TG-API' },
  { id: 'mysql',    label: 'MySQL',       icon: '◫', color: '#f59e0b', desc: 'MySQL 8.0 / StatefulSet Replicas: 1\nHeadless Service (DNS)\nEBS PVC 20Gi (Retain)' },
  { id: 'redis',    label: 'Redis',       icon: '◪', color: '#ef4444', desc: 'Redis 7 / StatefulSet Replicas: 1\nHeadless Service (DNS)\nEBS PVC 5Gi (Retain)' },
  { id: 'jenkins',  label: 'Jenkins',     icon: '⚙', color: '#a855f7', desc: 'Helm (jenkins/jenkins)\nMgmt Node 전용 (Taint/Toleration)\nNodePort 30001 → jenkins.hyuk-1610.com' },
  { id: 'argocd',   label: 'ArgoCD',      icon: '⟳', color: '#ec4899', desc: 'Helm (argo/argo-cd)\nMgmt Node 전용 (Taint/Toleration)\nNodePort 30002 → argocd.hyuk-1610.com' },
  { id: 'prom',     label: 'Prometheus',  icon: '◉', color: '#f97316', desc: 'kube-prometheus-stack (Helm)\nCluster 메트릭 수집\nNodePort 30090 → prometheus.hyuk-1610.com' },
  { id: 'grafana',  label: 'Grafana',     icon: '▤', color: '#f97316', desc: 'kube-prometheus-stack 포함\n메트릭 시각화 대시보드\nNodePort 30300 → grafana.hyuk-1610.com' },
  { id: 'es',       label: 'Elasticsearch',icon:'⬡', color: '#10b981', desc: 'Helm (elastic/elasticsearch)\nStatefulSet Replicas: 2\nEBS PVC 30Gi / 로그 저장소' },
  { id: 'kibana',   label: 'Kibana',      icon: '▣', color: '#10b981', desc: 'Helm (elastic/kibana)\n로그 시각화 대시보드\nNodePort 30561 → kibana.hyuk-1610.com' },
];

function InfoCard({ item, onClose }) {
  return (
    <div style={styles.infoCard}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <span style={{ color: item.color, fontSize: '1.2rem' }}>{item.icon} {item.label}</span>
        <button onClick={onClose} style={styles.closeBtn}>✕</button>
      </div>
      <pre style={styles.infoText}>{item.desc}</pre>
    </div>
  );
}

export default function Architecture() {
  const [selected, setSelected] = useState(null);

  return (
    <div>
      <div style={styles.pageHeader}>
        <div style={styles.pageTitle}>Architecture</div>
        <div style={styles.pageDesc}>AWS 인프라 및 K8s 클러스터 구조 · 각 컴포넌트를 클릭하여 상세 정보 확인</div>
      </div>

      {selected && <InfoCard item={selected} onClose={() => setSelected(null)} />}

      {/* AWS Infra */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-title">⬡ AWS Infrastructure Layer</div>
        <div style={styles.grid}>
          {INFRA.map(item => (
            <div
              key={item.id}
              style={{ ...styles.node, borderColor: item.color + '55', cursor: 'pointer' }}
              onClick={() => setSelected(item)}
            >
              <span style={{ fontSize: '1.4rem' }}>{item.icon}</span>
              <span style={{ color: item.color, fontWeight: 700, fontSize: '0.85rem' }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* K8s Layer */}
      <div className="card">
        <div className="card-title">◎ Kubernetes Workload Layer</div>
        <div style={styles.grid}>
          {K8S.map(item => (
            <div
              key={item.id}
              style={{ ...styles.node, borderColor: item.color + '55', cursor: 'pointer' }}
              onClick={() => setSelected(item)}
            >
              <span style={{ fontSize: '1.4rem' }}>{item.icon}</span>
              <span style={{ color: item.color, fontWeight: 700, fontSize: '0.85rem' }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Traffic Flow */}
      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="card-title">→ Traffic Flow</div>
        <div style={styles.flow}>
          {['User', 'Route53', 'ALB', 'NodePort', 'Frontend Pod', 'Backend Pod', 'MySQL / Redis'].map((s, i, arr) => (
            <React.Fragment key={s}>
              <span style={styles.flowStep}>{s}</span>
              {i < arr.length - 1 && <span style={styles.arrow}>→</span>}
            </React.Fragment>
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
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' },
  node: {
    background: 'var(--bg2)',
    border: '1px solid',
    borderRadius: '10px',
    padding: '1rem 0.75rem',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '0.5rem',
    transition: 'transform 0.15s, box-shadow 0.15s',
  },
  infoCard: {
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    padding: '1.25rem',
    marginBottom: '1.5rem',
  },
  infoText: {
    fontFamily: 'var(--mono)',
    fontSize: '0.78rem',
    color: 'var(--text2)',
    lineHeight: 1.7,
    whiteSpace: 'pre-wrap',
  },
  closeBtn: {
    background: 'none', border: 'none',
    color: 'var(--text2)', cursor: 'pointer', fontSize: '0.9rem',
  },
  flow: {
    display: 'flex', flexWrap: 'wrap',
    alignItems: 'center', gap: '0.5rem',
    fontFamily: 'var(--mono)', fontSize: '0.8rem',
  },
  flowStep: {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '0.3rem 0.7rem',
    color: 'var(--accent)',
  },
  arrow: { color: 'var(--text2)' },
};
