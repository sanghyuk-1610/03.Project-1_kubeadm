# kubeadm 기반 3-Tier 서비스와 GitOps 파이프라인

> 관리형 서비스(EKS) 없이 **AWS 인프라 → Kubernetes 클러스터 → CI/CD → 관측**까지 직접 구성한 프로젝트입니다.
> Kubernetes가 내부에서 어떻게 동작하는지 손으로 확인하는 것이 목표였고, 이후 [Project2](https://github.com/sanghyuk-1610/04.Project-2_EKS)에서 같은 서비스를 Amazon EKS로 이관했습니다.

| 항목 | 내용 |
|---|---|
| 기간 | 2026.01 ~ 2026.09 (개인 프로젝트, 재직 중 병행) |
| 인프라 | Terraform (VPC 3 AZ, ALB, EC2, IAM, SG), Ansible |
| 클러스터 | kubeadm v1.30, containerd, Calico CNI, master 1 / worker 3 / mgmt 1 |
| CI/CD | GitHub Webhook → Jenkins (Kaniko) → Amazon ECR → ArgoCD (Kustomize) |
| 애플리케이션 | React + Nginx / Spring Boot 3.2 / MySQL 8.0 / Redis 7 |
| 보안 | RBAC (최소 권한 ServiceAccount), NetworkPolicy (DB, Redis 접근 제한), Security Context |
| 관측 | Prometheus, Grafana, Alertmanager, EFK (Elasticsearch, Fluent Bit, Kibana) |
| 시연 영상 | [YouTube 재생목록 (7개)](https://www.youtube.com/playlist?list=PLQ8ljByYd_BI) |
| 포트폴리오 | [노션 포트폴리오](https://subdued-seahorse-78c.notion.site/Infra-Engineer-Portfolio-432851afe7ad8129af41e30c477dbc60) |

---

## 아키텍처

![Architecture](docs/images/architecture.png)

- **네트워크** : VPC `10.0.0.0/16`, 3개 AZ에 Public / Private 서브넷, AZ별 NAT Gateway
- **진입점** : ALB 하나로 경로 기반(`/` 웹, `/api/*` API)과 호스트 기반(Jenkins, ArgoCD, Grafana, Kibana) 라우팅, ACM 와일드카드 인증서로 HTTPS 종료
- **노드** : Private 서브넷에 master 1대, AZ마다 worker 1대씩 3대, Jenkins, ArgoCD 전용 mgmt 노드 1대. 접근은 Bastion 경유 SSH만 허용
- **클러스터 구성 자동화** : `terraform apply`가 Ansible inventory를 생성 → Ansible이 swap 해제, 커널 모듈, containerd, kubeadm init / join, Calico 설치까지 한 번에 수행

## CI/CD (GitOps)

![CI/CD](docs/images/cicd.png)

1. `app-repo`에 push → GitHub Webhook이 Jenkins 실행
2. **Kaniko** Agent Pod가 Docker 데몬 없이 이미지를 빌드해 **ECR**에 push (태그 : Git SHA)
3. Jenkins가 `config-repo/overlays/prod`의 이미지 태그를 갱신해 커밋
4. **ArgoCD**가 `config-repo`를 감시하다가 자동 sync (`prune`, `selfHeal`)
5. Rolling Update + **HPA**(2 ~ 10, CPU 60%) + **PDB**(maxUnavailable 1)로 무중단 배포

## 안정성, 보안 설정

| 구분 | 적용 내용 |
|---|---|
| 자동 확장 | backend HPA `minReplicas 2` / `maxReplicas 10`, CPU 60% 기준 |
| 무중단 | PDB `maxUnavailable: 1`, Rolling Update |
| 상태 확인 | Liveness / Readiness Probe (frontend, backend, MySQL, Redis), backend는 Startup Probe 추가 |
| 컨테이너 보안 | `runAsNonRoot`, `readOnlyRootFilesystem` (쓰기 경로는 emptyDir로 분리) |
| 데이터 | MySQL, Redis StatefulSet, EBS gp3 StorageClass로 볼륨 유지 |
| 이미지 인증 | kubelet `ecr-credential-provider` + EC2 Instance Profile (IAM) |
| RBAC | backend `ClusterRole` (pods / nodes / events / deployments / HPA / PodMetrics 조회 + Pod 삭제만), Jenkins `Role` (jenkins 네임스페이스 Agent Pod 관리만) |
| NetworkPolicy | MySQL `3306`, Redis `6379`는 `app: backend` Pod에서만 접근 허용. frontend → DB 직접 접근 차단 검증 |

## 관측 (Observability)

| 구성 | 내용 |
|---|---|
| 메트릭 | `kube-prometheus-stack` (Prometheus, Grafana, Alertmanager), backend `ServiceMonitor`, 보존 7일, EBS gp3 10Gi |
| 로그 | Fluent Bit (DaemonSet) → Elasticsearch 7.17 → Kibana |
| 배치 | Prometheus, Grafana, Alertmanager, Elasticsearch, Kibana는 mgmt 노드에 `nodeSelector` + `toleration`으로 격리해 서비스 노드 자원과 분리. Fluent Bit은 DaemonSet으로 worker, mgmt 노드 전체에서 수집 |
| 접근 | ALB 호스트 기반 라우팅 (`grafana.` / `kibana.` 서브도메인) |

## 시연 영상

| 시연 | 확인 내용 | 영상 |
|---|---|---|
| CI/CD | push → Jenkins(Kaniko) 빌드 → ECR → ArgoCD 자동 sync → 롤링 배포 | [보기](https://youtu.be/Ht73IW8RzxM) |
| HPA | 부하 발생 → Pod 자동 확장 (2 → 4, 최대 10) → 부하 종료 후 축소 | [보기](https://youtu.be/Tl5i4eLm9TM) |
| Liveness Probe | `/healthz`가 500을 반환하면 kubelet이 컨테이너를 자동 재시작 | [보기](https://youtu.be/PE12B7Ce8U4) |
| Readiness Probe | 준비되지 않은 Pod를 Service 엔드포인트에서 제외 | [보기](https://youtu.be/FvCVjGsvgWU) |
| Pod 삭제 복구 | Pod 강제 삭제 → Deployment가 즉시 재생성, 서비스 유지 | [보기](https://youtu.be/kj4A9pf_lKA) |
| 로드밸런싱 | 요청이 여러 backend Pod로 분산 | [보기](https://youtu.be/ypfpz0MecL0) |
| 데이터 계층 | MySQL 쓰기 / 읽기, Redis Cache Hit / Miss 비교 | [보기](https://youtu.be/h0AAjvFvL6k) |

## 트러블슈팅 (7건)

| 문제 | 원인 | 해결 |
|---|---|---|
| 로컬에서 backend 이미지 빌드 실패 | macOS 로컬 환경에서 `eclipse-temurin:17-jre-alpine` 베이스 이미지 미지원 | Dockerfile 베이스 이미지 수정 |
| Jenkins 플러그인 다운로드 실패 (`UnknownHostException`) | Pod 내부에서 외부 도메인 DNS 해석 실패 | 클러스터 DNS가 VPC DNS 서버를 직접 바라보도록 수정 |
| GitHub Webhook으로 Jenkins가 실행되지 않음 | Jenkins 설정의 저장소 이름 오타 | 설정 수정 |
| Jenkins 빌드 무한 루프 | 빌드 후 `config-repo` 커밋이 다시 빌드 트리거가 됨 | `config-repo` 경로를 트리거 대상에서 제외 |
| `git push` rejected (non-fast-forward) | 로컬 작업 중 Jenkins가 `config-repo`에 자동 커밋, 푸시해 브랜치가 갈라짐 | `git pull origin main --no-rebase`로 병합 후 다시 push |
| frontend `ImagePullBackOff` (ECR) | Kubernetes 1.27부터 kubelet 내장 ECR 인증 제거 | `ecr-credential-provider` 플러그인 + kubelet 설정 + IAM Instance Profile 구성 |
| Webhook 트리거가 최초 1회만 동작 | 이미 종료된 동적 Agent Pod를 참조 (`no such computer`) | Git 작업(Controller)과 이미지 빌드(Kaniko Pod) 실행 위치 분리 |

## 디렉터리 구조

```text
.
├── infra/
│   ├── hyuk/            # Terraform 루트 (VPC, ALB, EC2, IAM, SG, Ansible inventory 생성)
│   ├── modules/         # vpc, alb, ec2, iam, securitygroup 모듈
│   └── k8s-ansible/     # 노드 사전 설정, kubeadm init / join, Calico 설치
├── cluster/             # ArgoCD 대상 밖, kubectl / Helm으로 직접 적용
│   ├── rbac/            # backend ClusterRole, Jenkins Role + Binding
│   ├── network-policy/  # mysql-allow, redis-allow
│   └── observability/   # kube-prometheus-stack, EFK Helm values + install.sh
├── app-repo/
│   ├── frontend/        # React + Nginx (multi-stage build)
│   ├── backend/         # Spring Boot 3.2, Fabric8 Kubernetes Client
│   └── Jenkinsfile      # Checkout → Build & Push (frontend / backend) → Update Config Repo
└── config-repo/
    ├── base/            # frontend, backend, mysql, redis (Deployment, StatefulSet, HPA, PDB, Service)
    ├── overlays/prod/   # 이미지 태그, 환경별 패치 (Kustomize)
    └── argocd/          # AppProject, Application (자동 sync)
```

> 세부 명세 : [infra/README.md](infra/README.md) (인프라 명세) / [app-repo/README.md](app-repo/README.md) (대시보드 앱 기능 명세)
