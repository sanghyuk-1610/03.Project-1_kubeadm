import React, { useState, useEffect } from 'react';
import { getNodes } from '../api';

/* ─── 실시간 Node 정보 ─────────────────────────────────────
   설계값(CIDR · Instance Type · AZ)은 아래 DETAILS에 Static으로 두고,
   재구축할 때마다 바뀌는 값(노드명 · Private IP · 상태)만 K8s API에서 채운다.
   하드코딩하면 클러스터를 새로 올릴 때마다 화면이 실제와 어긋나기 때문.
------------------------------------------------------------ */

// 노드명 ip-10-0-101-167 → Private IP 10.0.101.167
function nodeIp(name) {
  const m = /^ip-(\d+)-(\d+)-(\d+)-(\d+)$/.exec(name || '');
  return m ? `${m[1]}.${m[2]}.${m[3]}.${m[4]}` : null;
}

// 세 번째 옥텟으로 Private Subnet(=AZ) 판별 : 101=AZ-a, 102=AZ-c, 103=AZ-d
function nodeOctet(name) {
  const ip = nodeIp(name);
  return ip ? Number(ip.split('.')[2]) : null;
}

const findWorker = (nodes, octet) =>
  nodes.find(n => n.role === 'Worker' && nodeOctet(n.name) === octet);

// DETAILS 키 → 대응하는 실제 노드를 고르는 규칙
const NODE_MATCH = {
  master:  ns => ns.find(n => n.role === 'Control Plane'),
  worker1: ns => findWorker(ns, 101),
  worker2: ns => findWorker(ns, 102),
  worker3: ns => findWorker(ns, 103),
  jenkins: ns => ns.find(n => n.role === 'Management'),
};

// Static 스펙 뒤에 실시간 노드 정보를 덧붙인다
function withLiveNode(detail, key, nodes) {
  const pick = NODE_MATCH[key];
  if (!detail || !pick || !nodes.length) return detail;
  const node = pick(nodes);
  if (!node) return detail;
  return {
    ...detail,
    specs: [
      ...detail.specs,
      ['— LIVE —', 'K8s API 실시간 조회'],
      ['Node 명', node.name],
      ['Private IP', nodeIp(node.name) || '—'],
      ['상태', node.status],
      ['kubelet', node.kubeletVersion],
    ],
  };
}

/* ─── Spec Data ──────────────────────────────────────────── */
const DETAILS = {
  internet: {
    title: 'Internet / End Users', icon: '🌐',
    tags: [{ l: 'Client', c: 'badge-info' }, { l: 'HTTPS', c: 'badge-info' }],
    desc: '최종 사용자가 브라우저를 통해 접근하는 진입점. Route53이 도메인을 ALB로 라우팅하며, ACM 인증서로 TLS 종료.',
    specs: [
      ['DNS', 'Route53 — hyuk-1610.com'],
      ['Protocol', 'HTTPS (ACM Certificate)'],
      ['Entry Point', 'ALB (internet-facing)'],
      ['CDN', 'ALB 직접 연결 (CloudFront 없음)'],
      ['Region', 'ap-northeast-2 (Seoul)'],
    ],
  },
  alb: {
    title: 'Application Load Balancer', icon: '⚡',
    tags: [{ l: 'AWS ALB', c: 'badge-warning' }, { l: 'Layer 7', c: 'badge-info' }],
    desc: '단일 ALB에서 Path 기반 라우팅으로 Frontend + Backend를 분기 처리. HTTP → HTTPS 강제 리다이렉트.',
    specs: [
      ['Scheme', 'internet-facing'],
      ['AZs', 'ap-northeast-2a / 2c / 2d'],
      ['Listener :80', 'HTTP → HTTPS :443 (301 Redirect)'],
      ['Listener :443', 'ACM TLS 인증서 적용'],
      ['Rule 1', '/api/** → backend (NodePort 30081)'],
      ['Rule 2', '/* → frontend (NodePort 30080)'],
      ['Health Check', '/healthz · interval 30s · threshold 2'],
      ['SG Inbound', '0.0.0.0/0 → :80, :443'],
      ['SG Outbound', '10.0.0.0/16 → :30080, :30081'],
    ],
  },
  master: {
    title: 'Master Node — Control Plane', icon: '◈',
    tags: [{ l: 'Kubernetes', c: 'badge-purple' }, { l: 'Control Plane', c: 'badge-info' }],
    desc: 'kubeadm으로 구성된 단일 Control Plane. etcd는 Master 로컬에 단일 인스턴스로 운영.',
    specs: [
      ['Instance', 't3.large — 2 vCPU / 8 GB RAM'],
      ['Subnet', '10.0.101.0/24 — ap-northeast-2a'],
      ['kube-apiserver', ':6443 (TLS) — REST API'],
      ['etcd', ':2379/:2380 — 클러스터 상태 저장소'],
      ['Scheduler', 'Pod 배치 노드 결정'],
      ['Ctrl Manager', 'ReplicaSet · HPA · Node 감시'],
      ['CNI', 'Calico — Pod CIDR 192.168.0.0/16'],
      ['Service CIDR', '10.96.0.0/12'],
    ],
  },
  worker1: {
    title: 'Worker Node 1 — ap-northeast-2a', icon: '▣',
    tags: [{ l: 'Worker', c: 'badge-info' }, { l: 'AZ-a', c: 'badge-purple' }],
    desc: 'TopologySpreadConstraints 설정으로 Frontend Pod가 이 노드에 분산 배치.',
    specs: [
      ['Instance', 't3.large — 2 vCPU / 8 GB RAM'],
      ['AZ', 'ap-northeast-2a'],
      ['Subnet', '10.0.101.0/24'],
      ['NodePort', ':30080 (frontend), :30081 (backend)'],
      ['Running Pods', 'frontend-deployment-*, backend-deployment-*'],
      ['CRI', 'containerd 1.6'],
      ['kubelet', ':10250'],
    ],
  },
  worker2: {
    title: 'Worker Node 2 — ap-northeast-2c', icon: '▣',
    tags: [{ l: 'Worker', c: 'badge-info' }, { l: 'AZ-c', c: 'badge-purple' }],
    desc: 'Backend HPA Scale-Out 발생 시 가용 노드. PodAntiAffinity로 분산 배치 보장.',
    specs: [
      ['Instance', 't3.large — 2 vCPU / 8 GB RAM'],
      ['AZ', 'ap-northeast-2c'],
      ['Subnet', '10.0.102.0/24'],
      ['NodePort', ':30080 (frontend), :30081 (backend)'],
      ['Running Pods', 'frontend-deployment-*, backend-deployment-*'],
      ['CRI', 'containerd 1.6'],
      ['kubelet', ':10250'],
    ],
  },
  worker3: {
    title: 'Worker Node 3 — ap-northeast-2d', icon: '▣',
    tags: [{ l: 'Worker', c: 'badge-info' }, { l: 'AZ-d', c: 'badge-purple' }],
    desc: 'Backend 전용 노드. HPA 최대 10 replicas 시 이 노드까지 확장.',
    specs: [
      ['Instance', 't3.large — 2 vCPU / 8 GB RAM'],
      ['AZ', 'ap-northeast-2d'],
      ['Subnet', '10.0.103.0/24'],
      ['NodePort', ':30080 (frontend), :30081 (backend)'],
      ['Running Pods', 'backend-deployment-* (HPA 확장 시)'],
      ['CRI', 'containerd 1.6'],
      ['kubelet', ':10250'],
    ],
  },
  frontend: {
    title: 'Frontend — React + Nginx', icon: '◻',
    tags: [{ l: 'Deployment', c: 'badge-info' }, { l: 'NodePort :30080', c: 'badge-orange' }],
    desc: 'nginx:alpine 기반 멀티스테이지 빌드. /api/** 요청은 proxy_pass로 Backend Service로 전달.',
    specs: [
      ['Image', '{ECR}/frontend:{GIT_SHA}'],
      ['Replicas', '2 (고정) — TopologySpreadConstraints'],
      ['Port', 'containerPort :80 → Service NodePort :30080'],
      ['Service', 'NodePort (ClusterIP + 외부 노출)'],
      ['CPU Req / Limit', '100m / 300m'],
      ['Mem Req / Limit', '128Mi / 256Mi'],
      ['Liveness', '/healthz · initialDelay 10s · period 10s'],
      ['Readiness', '/healthz · period 5s'],
      ['Nginx Proxy', '/api/** → proxy_pass http://backend:8080'],
      ['SecurityContext', 'runAsUser 101 · readOnlyRootFilesystem'],
    ],
  },
  backend: {
    title: 'Backend API — Spring Boot', icon: '◼',
    tags: [{ l: 'Deployment', c: 'badge-info' }, { l: 'HPA 2~10', c: 'badge-success' }, { l: 'NodePort :30081', c: 'badge-orange' }],
    desc: 'CPU 60% 초과 시 HPA가 자동 Scale-Out. MySQL Write/Read, Redis 캐시 레이어 연동.',
    specs: [
      ['Image', '{ECR}/backend:{GIT_SHA}'],
      ['Replicas', '2 (min) ~ 10 (max) — HPA'],
      ['HPA Metric', 'CPU utilization target 60%'],
      ['Port', 'containerPort :8080 → Service NodePort :30081'],
      ['Service', 'NodePort (ClusterIP + 외부 노출)'],
      ['CPU Req / Limit', '250m / 500m'],
      ['Mem Req / Limit', '512Mi / 1Gi'],
      ['Startup', '/healthz · period 10s · failThreshold 12 (최대 120s)'],
      ['Liveness', '/healthz · initialDelay 0s · period 10s'],
      ['Readiness', '/readyz · period 5s'],
      ['Topology', 'TopologySpreadConstraints maxSkew:1'],
      ['SecurityContext', 'runAsUser 999 · readOnlyRootFilesystem'],
    ],
  },
  mysql: {
    title: 'MySQL 8.0 — StatefulSet', icon: '🗄',
    tags: [{ l: 'StatefulSet', c: 'badge-warning' }, { l: 'EBS gp3 20Gi', c: 'badge-info' }],
    desc: 'Headless Service로 Pod 직접 DNS 접근. 영구 데이터는 EBS gp3에 PVC로 마운트.',
    specs: [
      ['Service Type', 'Headless (ClusterIP: None)'],
      ['DNS', 'mysql-0.mysql-headless.app.svc.cluster.local'],
      ['Port', ':3306'],
      ['Storage', 'EBS gp3 20Gi — EBS CSI Driver'],
      ['PVC', 'mysql-data-mysql-0'],
      ['Database', 'demodb (visitors, orders, products)'],
      ['CPU Req / Limit', '250m / 500m'],
      ['Mem Req / Limit', '512Mi / 1Gi'],
      ['스키마 생성', 'JPA ddl-auto: update + DataInitConfig 시드'],
      ['SecurityContext', 'runAsUser 999 · fsGroup 999 · readOnlyRootFS'],
    ],
  },
  redis: {
    title: 'Redis 7 — StatefulSet', icon: '⚡',
    tags: [{ l: 'StatefulSet', c: 'badge-warning' }, { l: 'Cache', c: 'badge-success' }, { l: 'EBS gp3 5Gi', c: 'badge-info' }],
    desc: '캐시 HIT 시 MySQL 조회 없이 메모리 응답. MISS 시 DB 조회 후 캐시 저장 (TTL 10분).',
    specs: [
      ['Service Type', 'Headless (ClusterIP: None)'],
      ['DNS', 'redis-0.redis-headless.app.svc.cluster.local'],
      ['Port', ':6379'],
      ['Storage', 'EBS gp3 5Gi'],
      ['PVC', 'redis-data-redis-0'],
      ['Cache TTL', '10분 (products::all)'],
      ['Mode', 'Standalone'],
      ['인증', '--requirepass (redis-secret/password)'],
      ['CPU Req / Limit', '100m / 300m'],
      ['Mem Req / Limit', '256Mi / 512Mi'],
      ['SecurityContext', 'runAsUser 999 · fsGroup 999 · readOnlyRootFS'],
    ],
  },
  jenkins: {
    title: 'Jenkins CI', icon: '⚙',
    tags: [{ l: 'CI', c: 'badge-warning' }, { l: 'K8s Pod', c: 'badge-info' }],
    desc: 'GitHub Webhook으로 자동 트리거. 빌드 → 테스트 → ECR 푸시 → Config Repo 태그 업데이트.',
    specs: [
      ['URL', 'jenkins.hyuk-1610.com'],
      ['Host', 'K8s Pod — jenkins namespace / mgmt-node(t3.xlarge)'],
      ['Trigger', 'GitHub Webhook — push to main'],
      ['Stage 1', 'Checkout — checkout scm + IMAGE_TAG 산출'],
      ['Stage 2', 'Build & Push Frontend — Kaniko → ECR'],
      ['Stage 3', 'Build & Push Backend — Kaniko → ECR'],
      ['Stage 4', 'Update Config Repo — patch yaml 태그 치환 → git push'],
    ],
  },
  ecr: {
    title: 'Amazon ECR', icon: '🐳',
    tags: [{ l: 'AWS ECR', c: 'badge-warning' }, { l: 'Private Registry', c: 'badge-info' }],
    desc: '프라이빗 컨테이너 레지스트리. Jenkins → push, K8s Worker Node → pull.',
    specs: [
      ['Region', 'ap-northeast-2'],
      ['Registry URL', '{ACCOUNT_ID}.dkr.ecr.ap-northeast-2.amazonaws.com'],
      ['Repos', 'backend, frontend'],
      ['Image Tag', '{GIT_COMMIT_SHA_8} — latest 미사용 (Immutable)'],
      ['Auth (Push)', 'IAM Role — EC2 Instance Profile (Jenkins)'],
      ['Auth (Pull)', 'IAM Instance Profile + ecr-credential-provider'],
      ['Lifecycle', '최근 10개 이미지 유지'],
      ['Scan', 'ECR Basic Scan on push'],
    ],
  },
  configrepo: {
    title: 'Config Repository', icon: '📄',
    tags: [{ l: 'GitHub', c: 'badge-info' }, { l: 'Kustomize', c: 'badge-purple' }],
    desc: 'App Repo와 Config Repo 분리 (GitOps 원칙). Jenkins가 이미지 태그 업데이트 → ArgoCD가 감지 후 자동 배포.',
    specs: [
      ['Purpose', 'K8s manifest 전용 — App Repo와 완전 분리'],
      ['Tool', 'Kustomize — base + overlays/prod'],
      ['Auto Update', 'Jenkins: sed 로 patch yaml 태그 치환 → git push'],
      ['Tracked Files', 'overlays/prod/{frontend,backend}-patch.yaml'],
      ['ArgoCD Watch', '3분 polling + GitHub Webhook'],
      ['Branch', 'main'],
    ],
  },
  argocd: {
    title: 'ArgoCD — GitOps CD', icon: '⟳',
    tags: [{ l: 'CD', c: 'badge-success' }, { l: 'GitOps', c: 'badge-purple' }],
    desc: 'Config Repo 변경 감지 후 Kubernetes 자동 배포. Drift 발생 시 selfHeal로 자동 복구.',
    specs: [
      ['URL', 'argocd.hyuk-1610.com'],
      ['Host', 'Kubernetes argocd namespace'],
      ['Sync Policy', 'automated — prune:true, selfHeal:true'],
      ['Source', 'Config Repo — overlays/prod'],
      ['Target Cluster', 'in-cluster (kubernetes.default.svc)'],
      ['Target Namespace', 'app'],
      ['Strategy', 'Kubernetes Rolling Update'],
      ['Poll Interval', '3분 (+ GitHub Webhook)'],
    ],
  },
  developer: {
    title: 'Developer', icon: '👨‍💻',
    tags: [{ l: 'Source', c: 'badge-info' }],
    desc: '코드 변경 후 GitHub App Repo에 push. Webhook으로 Jenkins CI 파이프라인이 자동 트리거.',
    specs: [
      ['Workflow', 'git commit → git push → CI/CD 자동화'],
      ['Tools', 'VS Code, IntelliJ IDEA'],
      ['CI Trigger', 'GitHub Webhook → Jenkins /github-webhook/'],
      ['Monitoring', 'Jenkins URL, ArgoCD URL 대시보드 확인'],
      ['Config Access', 'Config Repo 직접 수정 가능 (수동 배포)'],
    ],
  },
  github: {
    title: 'GitHub — App Repository', icon: '🐙',
    tags: [{ l: 'Source Control', c: 'badge-info' }],
    desc: '애플리케이션 코드 저장소. Dockerfile, Jenkinsfile 포함. Config Repo와 완전 분리.',
    specs: [
      ['Contents', 'frontend/src, backend/src, Dockerfile, Jenkinsfile'],
      ['Branch', 'main (default)'],
      ['Webhook', 'Jenkins CI 트리거 — POST /github-webhook/'],
      ['Separation', 'App Repo (코드) / Config Repo (manifest) 분리'],
    ],
  },
  k8sdeploy: {
    title: 'Kubernetes — Rolling Update 배포', icon: '☸',
    tags: [{ l: 'Kubernetes', c: 'badge-purple' }, { l: 'Rolling Update', c: 'badge-success' }],
    desc: 'ArgoCD가 Config Repo의 이미지 태그 변경을 감지하여 Kubernetes에 Rolling Update 배포.',
    specs: [
      ['Strategy', 'RollingUpdate — maxSurge:1, maxUnavailable:0'],
      ['Namespace', 'app'],
      ['Targets', 'frontend Deployment + backend Deployment'],
      ['ArgoCD', 'Sync 완료 후 Health 상태 확인'],
      ['Zero Downtime', '구 Pod → 신 Pod 순차 교체'],
      ['Rollback', 'ArgoCD 이전 revision으로 즉시 롤백 가능'],
    ],
  },
};

/* ─── Arrows ─────────────────────────────────────────────── */
function VArrow({ num }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', padding:'4px 0', gap:'2px' }}>
      <div style={{ width:'2px', height:'20px', background:'#94a3b8' }} />
      <div style={{ width:0, height:0, borderLeft:'5px solid transparent', borderRight:'5px solid transparent', borderTop:'7px solid #94a3b8' }} />
      {num != null && (
        <div style={{ marginTop:'3px', width:'22px', height:'22px', background:'#f97316', color:'#fff', borderRadius:'50%', fontSize:'0.62rem', fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 2px 6px rgba(249,115,22,.4)' }}>{num}</div>
      )}
    </div>
  );
}
function HArrow({ num }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'3px', padding:'0 2px', alignSelf:'center' }}>
      {num != null && (
        <div style={{ width:'20px', height:'20px', background:'#f97316', color:'#fff', borderRadius:'50%', fontSize:'0.6rem', fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, boxShadow:'0 2px 6px rgba(249,115,22,.4)' }}>{num}</div>
      )}
      <div style={{ display:'flex', alignItems:'center' }}>
        <div style={{ width:'22px', height:'2px', background:'#94a3b8' }} />
        <div style={{ width:0, height:0, borderTop:'4px solid transparent', borderBottom:'4px solid transparent', borderLeft:'6px solid #94a3b8' }} />
      </div>
    </div>
  );
}

/* ─── Detail Panel ───────────────────────────────────────── */
function DetailPanel({ detail, onClose }) {
  return (
    <div style={{ background:'#fff', border:'1.5px solid #e2e8f0', borderRadius:'14px', overflow:'hidden', position:'sticky', top:'1rem', animation:'slideIn .2s ease', boxShadow:'0 8px 24px rgba(0,0,0,.12)' }}>
      <div style={{ padding:'1.25rem 1.4rem', borderBottom:'1px solid #e2e8f0', background:'#f8fafc' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:'.75rem' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'.75rem' }}>
            <span style={{ fontSize:'1.5rem', lineHeight:1 }}>{detail.icon}</span>
            <div style={{ fontWeight:800, fontSize:'1.02rem', color:'#0f172a', lineHeight:1.25 }}>{detail.title}</div>
          </div>
          <button onClick={onClose} style={{ background:'transparent', border:'none', color:'#94a3b8', cursor:'pointer', fontSize:'1rem', padding:'.2rem .4rem', lineHeight:1, flexShrink:0, borderRadius:'6px' }}>✕</button>
        </div>
        <div style={{ display:'flex', gap:'.35rem', flexWrap:'wrap' }}>
          {detail.tags.map(t => <span key={t.l} className={`badge ${t.c}`}>{t.l}</span>)}
        </div>
      </div>
      <div style={{ padding:'1.1rem 1.4rem' }}>
        {detail.desc && (
          <div style={{ fontSize:'0.84rem', color:'#475569', lineHeight:1.85, marginBottom:'1rem', paddingBottom:'.9rem', borderBottom:'1px solid #e2e8f0' }}>
            {detail.desc}
          </div>
        )}
        <div style={{ display:'flex', flexDirection:'column' }}>
          {detail.specs.map(([k, v], i) => (
            <div key={i} style={{ display:'flex', gap:'.75rem', padding:'.45rem 0', borderBottom:i < detail.specs.length-1 ? '1px solid #f1f5f9' : 'none', alignItems:'flex-start' }}>
              <span style={{ fontFamily:'var(--mono)', fontSize:'0.66rem', color:'#94a3b8', flexShrink:0, width:'100px', paddingTop:'1px', lineHeight:1.5 }}>{k}</span>
              <span style={{ fontFamily:'var(--mono)', fontSize:'0.74rem', color:'#0f172a', flex:1, lineHeight:1.6 }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function EmptyPanel() {
  return (
    <div style={{ background:'#fff', border:'2px dashed #e2e8f0', borderRadius:'14px', padding:'3rem 2rem', textAlign:'center' }}>
      <div style={{ fontSize:'2.2rem', color:'#cbd5e1', marginBottom:'.85rem' }}>◈</div>
      <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#94a3b8', marginBottom:'.4rem' }}>컴포넌트 선택</div>
      <div style={{ fontSize:'0.75rem', color:'#cbd5e1', lineHeight:1.9 }}>다이어그램의 컴포넌트를 클릭하면<br />상세 스펙이 여기 표시됩니다</div>
    </div>
  );
}

/* ─── Diagram Components (Design 2) ──────────────────────── */
function Sect({ title, subtitle, icon, headerColor, contentBg, borderColor, children, compact }) {
  return (
    <div style={{ background:'#fff', border:`2px solid ${borderColor}`, borderRadius:'12px', overflow:'hidden' }}>
      <div style={{ background:headerColor, padding:compact ? '8px 14px' : '10px 16px', display:'flex', alignItems:'center', gap:'8px' }}>
        {icon && <span style={{ fontSize:compact ? '1rem' : '1.1rem' }}>{icon}</span>}
        <div style={{ flex:1 }}>
          <div style={{ fontSize:compact ? '0.8rem' : '0.9rem', fontWeight:800, color:'#ffffff', letterSpacing:'0.01em' }}>{title}</div>
          {subtitle && <div style={{ fontSize:'0.65rem', color:'rgba(255,255,255,0.78)', marginTop:'1px' }}>{subtitle}</div>}
        </div>
      </div>
      <div style={{ padding:compact ? '0.65rem' : '1rem', background:contentBg }}>{children}</div>
    </div>
  );
}

function SvcNode({ id, icon, label, sub, selected, onSelect, iconBg='#dbeafe', accentColor='#2563eb' }) {
  const a = selected === id;
  return (
    <div onClick={() => onSelect(a?null:id)} style={{ background:a?`${accentColor}0d`:'#fff', border:`1.5px solid ${a?accentColor:'#e2e8f0'}`, borderLeft:`4px solid ${accentColor}`, borderRadius:'8px', padding:'12px 10px', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:'8px', textAlign:'center', transition:'all .15s', boxShadow:a?`0 0 0 3px ${accentColor}1a`:'0 1px 3px rgba(0,0,0,.06)', minWidth:'88px', flex:1 }}>
      <div style={{ width:'48px', height:'48px', background:iconBg, borderRadius:'10px', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem' }}>{icon}</div>
      <div style={{ fontSize:'0.82rem', fontWeight:700, color:'#0f172a', lineHeight:1.2 }}>{label}</div>
      {sub && <div style={{ fontSize:'0.68rem', color:'#64748b', lineHeight:1.35 }}>{sub}</div>}
    </div>
  );
}

function HNode({ id, icon, label, sub, selected, onSelect, iconBg='#dbeafe', accentColor='#2563eb', flex }) {
  const a = selected === id;
  return (
    <div onClick={() => onSelect(a?null:id)} style={{ background:a?`${accentColor}0d`:'#fff', border:`1.5px solid ${a?accentColor:'#e2e8f0'}`, borderLeft:`4px solid ${accentColor}`, borderRadius:'8px', padding:'13px 16px', cursor:'pointer', display:'flex', alignItems:'center', gap:'13px', transition:'all .15s', boxShadow:a?`0 0 0 3px ${accentColor}1a`:'0 1px 3px rgba(0,0,0,.06)', flex:flex||undefined }}>
      <div style={{ width:'44px', height:'44px', background:iconBg, borderRadius:'10px', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>{icon}</div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:'0.88rem', fontWeight:700, color:'#0f172a' }}>{label}</div>
        {sub && <div style={{ fontSize:'0.72rem', color:'#64748b', marginTop:'3px', lineHeight:1.4 }}>{sub}</div>}
      </div>
      {a && <div style={{ width:'7px', height:'7px', borderRadius:'50%', background:accentColor, flexShrink:0 }} />}
    </div>
  );
}

function WorkerNode({ id, zone, ip, subnet, pods, selected, onSelect }) {
  const a = selected === id;
  return (
    <div onClick={() => onSelect(a?null:id)} style={{ background:a?'#eff6ff':'#fff', border:`2px solid ${a?'#2563eb':'#93c5fd'}`, borderTop:`4px solid #1d4ed8`, borderRadius:'8px', padding:'10px', cursor:'pointer', transition:'all .15s', boxShadow:a?'0 0 0 3px rgba(37,99,235,.18)':'none' }}>
      <div style={{ fontSize:'0.7rem', fontWeight:800, color:'#1d4ed8', marginBottom:'4px' }}>{zone}</div>
      <div style={{ fontFamily:'var(--mono)', fontSize:'0.6rem', color:'#64748b', marginBottom:'6px', lineHeight:1.4 }}>{ip}<br />{subnet}</div>
      {pods.map(p => (
        <div key={p} style={{ fontSize:'0.62rem', color:'#374151', background:'#eff6ff', borderRadius:'4px', padding:'3px 6px', marginBottom:'3px', display:'flex', alignItems:'center', gap:'4px', fontWeight:500 }}>
          <div style={{ width:'5px', height:'5px', borderRadius:'50%', background:'#16a34a', flexShrink:0 }} />
          {p}
        </div>
      ))}
    </div>
  );
}

function CNode({ id, icon, label, sub, selected, onSelect, accentColor='#2563eb', flex }) {
  const a = selected === id;
  return (
    <div onClick={() => onSelect(a?null:id)} style={{ background:a?`${accentColor}0d`:'#fff', border:`1.5px solid ${a?accentColor:'#e2e8f0'}`, borderLeft:`3px solid ${accentColor}`, borderRadius:'7px', padding:'7px 11px', cursor:'pointer', display:'flex', alignItems:'center', gap:'7px', transition:'all .15s', flex:flex||undefined, boxShadow:a?`0 0 0 2px ${accentColor}22`:'0 1px 2px rgba(0,0,0,.05)' }}>
      <span style={{ fontSize:'1rem', flexShrink:0 }}>{icon}</span>
      <div style={{ minWidth:0 }}>
        <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#0f172a', whiteSpace:'nowrap' }}>{label}</div>
        {sub && <div style={{ fontSize:'0.6rem', color:'#64748b', marginTop:'1px', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{sub}</div>}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 1 — 전체 구조도
═══════════════════════════════════════════════════════════ */
function OverviewContent({ selected, onSelect }) {
  const org='#ea580c', bl='#1d4ed8', gr='#15803d', am='#b45309', sky='#0369a1';
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'0' }}>
      {/* AWS */}
      <Sect title="AWS Infrastructure" subtitle="ap-northeast-2 · VPC 10.0.0.0/16" icon="☁" headerColor={org} contentBg="#fff7ed" borderColor={org} compact>
        <div style={{ display:'flex', alignItems:'center', gap:'0', marginBottom:'0.5rem' }}>
          <CNode id="internet" icon="🌐" label="End Users" sub="Route53 · HTTPS" selected={selected} onSelect={onSelect} accentColor={org} />
          <HArrow num={1} />
          <CNode id="alb" icon="⚡" label="ALB" sub=":80→HTTPS · path routing" selected={selected} onSelect={onSelect} accentColor={org} flex={1} />
        </div>
        <div style={{ display:'flex', justifyContent:'center', marginBottom:'0.4rem' }}><VArrow num={2} /></div>

        {/* K8s */}
        <Sect title="Kubernetes Cluster" subtitle="kubeadm v1.30 · Calico · Pod CIDR 192.168.0.0/16" icon="☸" headerColor={bl} contentBg="#eff6ff" borderColor={bl} compact>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'0.4rem', marginBottom:'0.5rem' }}>
            <CNode id="master" icon="◈" label="Control Plane" sub="10.0.101.0/24 · AZ-a" selected={selected} onSelect={onSelect} accentColor='#1e40af' />
            <CNode id="frontend" icon="◻" label="Frontend × 2" sub="NodePort :30080" selected={selected} onSelect={onSelect} accentColor={bl} />
            <CNode id="backend" icon="◼" label="Backend HPA" sub="2~10 pods · :30081" selected={selected} onSelect={onSelect} accentColor={bl} />
          </div>
          <div style={{ display:'flex', justifyContent:'center', marginBottom:'0.4rem' }}><VArrow num={3} /></div>
          {/* Data */}
          <Sect title="Data Layer" subtitle="StatefulSet · EBS CSI Driver" icon="🗄" headerColor={gr} contentBg="#f0fdf4" borderColor={gr} compact>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.4rem' }}>
              <CNode id="mysql" icon="🗄" label="MySQL 8.0" sub="Headless · :3306 · 20Gi" selected={selected} onSelect={onSelect} accentColor={gr} />
              <CNode id="redis" icon="⚡" label="Redis 7" sub="Headless · :6379 · 5Gi" selected={selected} onSelect={onSelect} accentColor={gr} />
            </div>
          </Sect>
        </Sect>
      </Sect>

      <div style={{ display:'flex', justifyContent:'center', padding:'2px 0' }}><VArrow /></div>

      {/* CI/CD */}
      <Sect title="배포 파이프라인" subtitle="GitOps · Jenkins CI + ArgoCD CD" icon="⚙" headerColor={am} contentBg="#fffbeb" borderColor={am} compact>
        <div style={{ display:'flex', alignItems:'center', gap:'0', flexWrap:'nowrap', overflowX:'auto' }}>
          {[
            { id:'developer', icon:'👨‍💻', label:'Developer', color:sky },
            null,
            { id:'github', icon:'🐙', label:'GitHub', color:sky },
            null,
            { id:'jenkins', icon:'⚙', label:'Jenkins', color:am },
            null,
            { id:'ecr', icon:'🐳', label:'ECR', color:'#1d4ed8' },
            null,
            { id:'configrepo', icon:'📄', label:'Config Repo', color:'#6d28d9' },
            null,
            { id:'argocd', icon:'⟳', label:'ArgoCD', color:gr },
          ].map((item, i) =>
            item === null
              ? <HArrow key={i} />
              : <CNode key={item.id} id={item.id} icon={item.icon} label={item.label} selected={selected} onSelect={onSelect} accentColor={item.color} flex={1} />
          )}
        </div>
      </Sect>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 2 — 인프라 아키텍처 (상세)
═══════════════════════════════════════════════════════════ */
function InfraContent({ selected, onSelect, nodes }) {
  // 실시간 IP (조회 전/실패 시에는 서브넷 대역으로 대체 표기)
  const ipOrSubnet = (octet, fallback) => {
    const n = findWorker(nodes, octet);
    return n ? nodeIp(n.name) : fallback;
  };
  const masterNode = nodes.find(n => n.role === 'Control Plane');
  const masterIp   = masterNode ? nodeIp(masterNode.name) : '—';
  const org='#ea580c', bl='#1d4ed8', gr='#15803d';

  return (
    <div>
      <Sect title="AWS Infrastructure" subtitle="ap-northeast-2 · VPC CIDR: 10.0.0.0/16 · 3 AZs" icon="☁" headerColor={org} contentBg="#fff7ed" borderColor={org}>
        {/* Internet → ALB */}
        <div style={{ display:'flex', alignItems:'center', gap:'0', marginBottom:'0.75rem' }}>
          <SvcNode id="internet" icon="🌐" label="End Users" sub="HTTPS / Route53" selected={selected} onSelect={onSelect} iconBg="#dbeafe" accentColor={org} />
          <HArrow num={1} />
          <HNode id="alb" icon="⚡" label="Application Load Balancer"
            sub={<span>internet-facing · HTTP:80→HTTPS:443 · <b>/api/**</b> → :30081 · <b>/*</b> → :30080</span>}
            selected={selected} onSelect={onSelect} iconBg="#fef3c7" accentColor={org} flex={1} />
        </div>
        <div style={{ display:'flex', justifyContent:'center', marginBottom:'0.75rem' }}><VArrow num={2} /></div>

        {/* K8s Cluster */}
        <Sect title="Kubernetes Cluster" subtitle="kubeadm v1.30 · Calico CNI · Pod CIDR 192.168.0.0/16 · Service CIDR 10.96.0.0/12" icon="☸" headerColor={bl} contentBg="#eff6ff" borderColor={bl}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1.7fr', gap:'0.75rem', marginBottom:'0.75rem' }}>

            {/* Control Plane */}
            <Sect title="Control Plane" subtitle={`t3.large · ${masterIp}`} icon="◈" headerColor='#1e40af' contentBg='#dbeafe' borderColor='#1e40af'>
              <div onClick={() => onSelect(selected==='master'?null:'master')} style={{ background:selected==='master'?'#e0f0ff':'#fff', border:`2px solid ${selected==='master'?'#2563eb':'#93c5fd'}`, borderLeft:`4px solid #1d4ed8`, borderRadius:'8px', padding:'12px', cursor:'pointer', transition:'all .15s' }}>
                <div style={{ fontSize:'0.78rem', fontWeight:800, color:'#0f172a', marginBottom:'8px' }}>◈ Master Node</div>
                <div style={{ fontFamily:'var(--mono)', fontSize:'0.62rem', color:'#1e40af', marginBottom:'8px' }}>{masterIp} · 10.0.101.0/24</div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'3px' }}>
                  {[['etcd',':2379'],['API Server',':6443'],['Scheduler','—'],['Ctrl Mgr','—']].map(([c,p]) => (
                    <div key={c} style={{ fontSize:'0.62rem', background:'#dbeafe', borderRadius:'4px', padding:'4px 6px', color:'#1d4ed8', fontWeight:600 }}>
                      {c}<span style={{ fontFamily:'var(--mono)', fontSize:'0.55rem', color:'#3b82f6', marginLeft:'3px' }}>{p}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Sect>

            {/* Worker Nodes */}
            <Sect title="Worker Nodes" subtitle="t3.large × 3 · Private Subnets" icon="▣" headerColor='#0369a1' contentBg='#e0f2fe' borderColor='#0369a1'>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:'0.4rem' }}>
                <WorkerNode id="worker1" zone="AZ-a" ip={ipOrSubnet(101, '—')} subnet="10.0.101.0/24" pods={['frontend','backend']} selected={selected} onSelect={onSelect} />
                <WorkerNode id="worker2" zone="AZ-c" ip={ipOrSubnet(102, '—')} subnet="10.0.102.0/24" pods={['frontend','backend']} selected={selected} onSelect={onSelect} />
                <WorkerNode id="worker3" zone="AZ-d" ip={ipOrSubnet(103, '—')} subnet="10.0.103.0/24" pods={['frontend','backend']} selected={selected} onSelect={onSelect} />
              </div>
            </Sect>
          </div>

          {/* Services */}
          <Sect title="Workloads" subtitle="namespace: app" icon="⚙" headerColor={gr} contentBg='#f0fdf4' borderColor={gr}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem' }}>
              <HNode id="frontend" icon="◻" label="Frontend"
                sub="React+Nginx · Deployment · Replicas:2 · NodePort :30080 · CPU 100m/200m · Mem 128Mi/256Mi"
                selected={selected} onSelect={onSelect} iconBg="#dcfce7" accentColor={gr} />
              <HNode id="backend" icon="◼" label="Backend API"
                sub="Spring Boot · Deployment · HPA 2~10 · NodePort :30081 · CPU 200m/500m · Mem 256Mi/512Mi"
                selected={selected} onSelect={onSelect} iconBg="#dcfce7" accentColor={gr} />
            </div>
          </Sect>
        </Sect>

        <div style={{ display:'flex', justifyContent:'center', margin:'0.75rem 0' }}><VArrow num={3} /></div>

        {/* Data Layer */}
        <Sect title="Data Layer" subtitle="StatefulSet · Headless Service · EBS CSI Driver (gp3)" icon="🗄" headerColor={gr} contentBg='#f0fdf4' borderColor={gr}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem' }}>
            <HNode id="mysql" icon="🗄" label="MySQL 8.0"
              sub="StatefulSet · Headless SVC · mysql-0.mysql.app · :3306 · EBS gp3 20Gi"
              selected={selected} onSelect={onSelect} iconBg="#fef3c7" accentColor={gr} />
            <HNode id="redis" icon="⚡" label="Redis 7"
              sub="StatefulSet · Headless SVC · redis-0.redis.app · :6379 · EBS gp3 5Gi · TTL 60s"
              selected={selected} onSelect={onSelect} iconBg="#fee2e2" accentColor='#dc2626' />
          </div>
        </Sect>
      </Sect>

      {/* Legend */}
      <div style={{ marginTop:'0.85rem', display:'flex', gap:'1rem', flexWrap:'wrap', alignItems:'center', padding:'0.65rem 1rem', background:'#f8fafc', borderRadius:'8px', border:'1px solid #e2e8f0' }}>
        {[['#ea580c','AWS / ALB'],['#1d4ed8','Kubernetes'],['#15803d','Data Layer / Services']].map(([c,l]) => (
          <div key={l} style={{ display:'flex', alignItems:'center', gap:'0.4rem' }}>
            <div style={{ width:'14px', height:'10px', borderRadius:'2px', background:c }} />
            <span style={{ fontSize:'0.65rem', color:'#64748b', fontWeight:500 }}>{l}</span>
          </div>
        ))}
        <div style={{ display:'flex', alignItems:'center', gap:'0.4rem' }}>
          <div style={{ width:'22px', height:'22px', background:'#f97316', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, boxShadow:'0 2px 6px rgba(249,115,22,.35)' }}>
            <span style={{ fontSize:'0.55rem', fontWeight:800, color:'#fff' }}>N</span>
          </div>
          <span style={{ fontSize:'0.65rem', color:'#64748b', fontWeight:500 }}>Request Flow</span>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 3 — 배포 파이프라인 (상세)
═══════════════════════════════════════════════════════════ */
function CiCdContent({ selected, onSelect }) {
  const sky='#0369a1', am='#b45309', bl='#1d4ed8', pu='#6d28d9', gr='#15803d';

  const STAGES = [
    { icon:'📥', name:'Checkout', desc:'checkout scm · IMAGE_TAG = git rev-parse --short HEAD' },
    { icon:'🏗', name:'Build & Push Frontend', desc:'Kaniko → ECR frontend:{GIT_SHA}' },
    { icon:'🏗', name:'Build & Push Backend', desc:'Kaniko → ECR backend:{GIT_SHA}' },
    { icon:'📄', name:'Update Config Repo', desc:'patch yaml 태그 치환 → git commit & push' },
  ];

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'0.6rem' }}>
      {/* Source */}
      <Sect title="Source Control" subtitle="개발자 코드 Push → Webhook 트리거" icon="💻" headerColor={sky} contentBg='#f0f9ff' borderColor={sky}>
        <div style={{ display:'flex', alignItems:'center', gap:'0' }}>
          <HNode id="developer" icon="👨‍💻" label="Developer" sub="git commit & push to main → CI/CD 자동 시작" selected={selected} onSelect={onSelect} iconBg="#dbeafe" accentColor={sky} flex={1} />
          <HArrow num={1} />
          <HNode id="github" icon="🐙" label="GitHub App Repo" sub="Dockerfile · Jenkinsfile 포함 · Webhook → Jenkins /github-webhook/" selected={selected} onSelect={onSelect} iconBg="#e0e7ff" accentColor={sky} flex={1} />
        </div>
      </Sect>
      <div style={{ display:'flex', justifyContent:'center' }}><VArrow num={2} /></div>

      {/* Jenkins CI */}
      <Sect title="Jenkins CI" subtitle="Kubernetes Pod · jenkins namespace · mgmt-node(t3.xlarge) · jenkins.hyuk-1610.com" icon="⚙" headerColor={am} contentBg='#fffbeb' borderColor={am}>
        <HNode id="jenkins" icon="⚙" label="Jenkins CI" sub="GitHub Webhook 트리거 · Jenkinsfile 파이프라인 실행 · Kaniko Agent Pod 동적 생성 · IAM Role로 ECR 인증" selected={selected} onSelect={onSelect} iconBg="#fed7aa" accentColor={am} />
        <div style={{ marginTop:'0.75rem', display:'flex', flexWrap:'wrap', gap:'0.35rem' }}>
          {STAGES.map((s, i) => (
            <div key={s.name} style={{ display:'flex', alignItems:'center', gap:'6px', background:'#fff', border:'1.5px solid #fcd34d', borderRadius:'7px', padding:'8px 11px', flex:1, minWidth:'110px' }}>
              <span style={{ fontSize:'1.05rem' }}>{s.icon}</span>
              <div>
                <div style={{ fontSize:'0.74rem', fontWeight:700, color:'#0f172a' }}>Stage {i+1}: {s.name}</div>
                <div style={{ fontSize:'0.63rem', color:'#64748b', marginTop:'1px' }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </Sect>
      <div style={{ display:'flex', justifyContent:'center' }}><VArrow num={3} /></div>

      {/* ECR */}
      <Sect title="Container Registry" subtitle="Amazon ECR · ap-northeast-2 · Private" icon="🐳" headerColor={bl} contentBg='#eff6ff' borderColor={bl}>
        <HNode id="ecr" icon="🐳" label="Amazon ECR" sub="{ACCOUNT}.dkr.ecr.ap-northeast-2.amazonaws.com · repos: frontend, backend · tag: {GIT_SHA} (Immutable)" selected={selected} onSelect={onSelect} iconBg="#dbeafe" accentColor={bl} />
      </Sect>
      <div style={{ display:'flex', justifyContent:'center' }}><VArrow num={4} /></div>

      {/* Config Repo */}
      <Sect title="Config Management" subtitle="GitHub Config Repo · Kustomize overlays/prod" icon="📄" headerColor={pu} contentBg='#f5f3ff' borderColor={pu}>
        <HNode id="configrepo" icon="📄" label="Config Repository" sub="frontend-patch.yaml · backend-patch.yaml 이미지 태그 → {GIT_SHA} 치환 → git commit & push" selected={selected} onSelect={onSelect} iconBg="#ede9fe" accentColor={pu} />
      </Sect>
      <div style={{ display:'flex', justifyContent:'center' }}><VArrow num={5} /></div>

      {/* ArgoCD + K8s */}
      <Sect title="GitOps Deploy" subtitle="ArgoCD → Kubernetes Rolling Update · Zero Downtime" icon="⟳" headerColor={gr} contentBg='#f0fdf4' borderColor={gr}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.6rem' }}>
          <HNode id="argocd" icon="⟳" label="ArgoCD CD"
            sub="Config Repo polling 3분 + Webhook · automated sync · selfHeal:true · prune:true"
            selected={selected} onSelect={onSelect} iconBg="#dcfce7" accentColor={gr} />
          <HNode id="k8sdeploy" icon="☸" label="Kubernetes"
            sub="Rolling Update · maxSurge:1 · maxUnavailable:0 · Zero Downtime 배포 · namespace: app"
            selected={selected} onSelect={onSelect} iconBg="#dcfce7" accentColor={gr} />
        </div>
      </Sect>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN
═══════════════════════════════════════════════════════════ */
const TABS = [
  { id:'overview', label:'전체 구조도',    sub:'System Overview' },
  { id:'infra',    label:'인프라 아키텍처', sub:'AWS · Kubernetes' },
  { id:'cicd',     label:'배포 파이프라인', sub:'Jenkins · ArgoCD · GitOps' },
];

export default function Architecture() {
  const [tab, setTab]           = useState('infra');
  const [selected, setSelected] = useState(null);
  const [nodes, setNodes]       = useState([]);

  // 노드 실물 정보는 K8s API에서 (실패해도 Static 스펙은 그대로 표시)
  useEffect(() => { getNodes().then(r => setNodes(r.data || [])).catch(() => {}); }, []);

  const detail    = selected ? withLiveNode(DETAILS[selected], selected, nodes) : null;
  const changeTab = id => { setTab(id); setSelected(null); };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Architecture</div>
        <div className="page-desc">AWS ap-northeast-2 · Kubernetes v1.30 · GitOps CI/CD · 컴포넌트 클릭 시 상세 스펙 확인</div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:'2px solid var(--border)', marginBottom:'1.5rem' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => changeTab(t.id)} style={{
            padding:'0.7rem 1.5rem', border:'none', background:'transparent', cursor:'pointer',
            borderBottom:`3px solid ${tab===t.id?'#2563eb':'transparent'}`, marginBottom:'-2px',
            transition:'all .15s', textAlign:'left',
          }}>
            <div style={{ fontSize:'0.88rem', fontWeight:700, color:tab===t.id?'#2563eb':'#64748b', lineHeight:1.2 }}>{t.label}</div>
            <div style={{ fontSize:'0.63rem', color:tab===t.id?'#93c5fd':'#94a3b8', marginTop:'2px' }}>{t.sub}</div>
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ display:'flex', gap:'1.4rem', alignItems:'flex-start' }}>
        <div style={{ flex:1, minWidth:0 }}>
          {tab==='overview' && <OverviewContent selected={selected} onSelect={setSelected} />}
          {tab==='infra'    && <InfraContent selected={selected} onSelect={setSelected} nodes={nodes} />}
          {tab==='cicd'     && <CiCdContent selected={selected} onSelect={setSelected} />}
        </div>
        <div style={{ width:'360px', flexShrink:0 }}>
          {detail
            ? <DetailPanel detail={detail} onClose={() => setSelected(null)} />
            : <EmptyPanel />
          }
        </div>
      </div>
    </div>
  );
}
