# 인프라 명세

## 1. 개요

- 프로젝트 : kubeadm 기반 3-Tier 서비스와 GitOps 파이프라인
- 시나리오 : 이커머스 서비스 구축
  - 사용자는 웹으로 접속해 상품을 주문
  - 주문 정보는 API를 거쳐 DB에 저장하고, 자주 조회하는 상품은 Redis에 캐시
  - 코드를 push하면 자동 배포
- 기간 : 2026.01 ~ 2026.09

## 2. AWS 인프라 (Terraform)

고가용성을 위해 3개 AZ에 나눠 구성했습니다.

### A. 네트워크 (VPC, Subnet)

- Region : `ap-northeast-2`
- VPC : `10.0.0.0/16`, DNS Hostname / Support 활성화
- AZ : `ap-northeast-2a`, `ap-northeast-2c`, `ap-northeast-2d`
- Public Subnet : `10.0.1.0/24`, `10.0.2.0/24`, `10.0.3.0/24`
  - 용도 : ALB, Bastion Host, NAT Gateway
  - `map_public_ip_on_launch = true`
- Private Subnet : `10.0.101.0/24`, `10.0.102.0/24`, `10.0.103.0/24`
  - 용도 : master, worker, mgmt 노드 (외부 직접 접근 차단)
  - 각 Private Subnet은 같은 AZ의 NAT Gateway로 나가도록 라우팅 테이블 분리
- Internet Gateway 1개, NAT Gateway 3개 (Public Subnet마다 1개)

### B. EC2

- OS : Ubuntu 22.04 LTS
- Bastion Host : 1대, `t3.micro`, Public Subnet
- master : 1대, `t3.large`, Private Subnet (Bastion 경유 접근)
- worker : 3대, `t3.large`, AZ마다 1대
  - Java 앱과 DB를 함께 돌리기에는 `t3.medium` 사양이 부족해 `t3.large` 선택
- mgmt : 1대, `t3.xlarge`, Private Subnet
  - Jenkins, ArgoCD와 관측 구성 요소(Prometheus, Grafana, Alertmanager, Elasticsearch, Kibana) 배치
  - `role=mgmt:NoSchedule` taint와 nodeSelector로 서비스 Pod와 분리

### C. 도메인, 인증서 (인프라 생성 후 수동 연결)

- Route 53 Public Hosted Zone : `hyuk-1610.com`
- ACM : `*.hyuk-1610.com` 와일드카드 인증서
- A 레코드 (Alias) : `hyuk-1610.com`, `www.hyuk-1610.com` → ALB

### D. ALB

- Internet-facing, Public Subnet 3개에 배치
- Listener : 80은 443으로 리다이렉트, 443은 ACM 인증서 적용
- 경로 기반 라우팅 (worker 노드 대상)

| Target Group | 포트 (NodePort) | 규칙 | Health Check |
|---|---|---|---|
| web-tg | 30080 | `/*` | `/healthz` |
| api-tg | 30081 | `/api/*` | `/healthz` |

- 호스트 기반 라우팅 (mgmt 노드 대상)

| Target Group | 포트 (NodePort) | 호스트 | Health Check |
|---|---|---|---|
| jenkins-tg | 30001 | `jenkins.hyuk-1610.com` | `/login` |
| argocd-tg | 30002 | `argocd.hyuk-1610.com` | `/` |
| grafana-tg | 30300 | `grafana.hyuk-1610.com` | `/api/health` |
| kibana-tg | 30561 | `kibana.hyuk-1610.com` | `/api/status` |

### E. Security Group

| SG | Inbound |
|---|---|
| ALB | 80, 443 from `0.0.0.0/0` |
| Bastion | 22 from `0.0.0.0/0` (키 기반 SSH) |
| master | 22 from Bastion / 6443 from worker, Bastion, mgmt / 2379-2380 from master / 10250-10252 from master, worker / 179(BGP), IP-in-IP(protocol 4) from master, worker |
| worker | 22 from Bastion / 30080-30081, 30300, 30561, 30090 from ALB / 10250 from master / 179, protocol 4 from master, worker / 전체 from worker, master, mgmt |
| mgmt | 22 from Bastion / 30001, 30002, 30300, 30561 from ALB / 전체 from master, worker |

### F. IAM (Instance Profile)

- worker, mgmt 노드에 `AmazonEC2ContainerRegistryFullAccess`, `AmazonEC2FullAccess` 부여
  - ECR 이미지 pull (`ecr-credential-provider`), EBS CSI Driver 볼륨 생성과 연결
  - 노드 위 모든 Pod가 이 권한을 함께 쓰는 구조라 Project2에서 Pod Identity로 바꿈

## 3. 애플리케이션, Kubernetes 구성

### A. 3-Tier

| 구분 | 기술 | 오브젝트 | 서비스 |
|---|---|---|---|
| Frontend | React (Nginx) | Deployment, replicas 2 | NodePort 30080 |
| Backend | Spring Boot 3.2 (Java 17) | Deployment, replicas 2, HPA 대상 | NodePort 30081 |
| MySQL | MySQL 8.0 | StatefulSet, replicas 1 | Headless Service |
| Redis | Redis 7 | StatefulSet, replicas 1 | Headless Service |

- MySQL, Redis는 복제 없이 단일 구성으로 단순화
- 데이터는 PVC + EBS gp3 (`fast-ebs-gp3` StorageClass)로 유지

### B. CI/CD

- Jenkins (CI) : 클러스터 내부 Pod. Checkout → Kaniko 이미지 빌드, ECR push → config-repo 이미지 태그 갱신
  - 이미지 태그 : Git commit SHA (`git rev-parse --short HEAD`)
- ArgoCD (CD) : `config-repo/overlays/prod` 변경을 감지해 클러스터에 자동 sync

### C. 관측

- Prometheus : 노드, Pod 메트릭 수집 (`kube-prometheus-stack`)
- Grafana : 대시보드
- EFK : Fluent Bit (DaemonSet) → Elasticsearch (StatefulSet) → Kibana (Deployment)

## 4. 트래픽 흐름

1. 사용자 → `hyuk-1610.com` → ALB → web-tg(30080) → Frontend Pod
2. Frontend Pod가 `index.html`, JS를 반환하고 브라우저에서 실행
3. 브라우저에서 입장 버튼 클릭 → `POST /api/visitors`
4. ALB(`/api/*`) → api-tg(30081) → worker 노드 → Backend Service → Backend Pod
5. Backend Pod가 MySQL에 저장하고 응답
