# Infrastructure Live Demo Dashboard

AWS 3-Tier 인프라 및 Kubernetes 클러스터를 시각화하고, 핵심 DevOps 기능을 직접 테스트, 시연할 수 있는 웹 애플리케이션.

- **접속 도메인** : `hyuk-1610.com` (현재 클러스터 운영 종료, 동작은 시연 영상 참고)
- **Swagger UI** : `http://localhost:8080/swagger-ui.html` (로컬)

---

## 기술 스택

| 구분               | 기술                                                            |
| ------------------ | --------------------------------------------------------------- |
| Frontend           | React 18.2, React Router v6, Axios, Recharts                 |
| Frontend Container | Nginx (multi-stage Docker build)                                |
| Backend            | Spring Boot 3.2 (Java 17), Spring Data JPA, Spring Data Redis |
| K8s 연동           | Fabric8 Kubernetes Client                                       |
| API 문서           | SpringDoc OpenAPI (Swagger UI)                                  |
| Database           | MySQL 8.0 (StatefulSet, EBS gp3 20Gi)                          |
| Cache              | Redis 7 (StatefulSet, EBS gp3 5Gi)                             |
| 로컬 검증          | docker-compose                                                  |

---

## 페이지 구성

| 경로                | 페이지         | 설명                                                                  |
| ------------------- | -------------- | --------------------------------------------------------------------- |
| `/`                 | 로그인         | 방문자 이름, 목적 입력 → MySQL `visitors` INSERT → Overview 이동       |
| `/app/overview`     | Overview       | 전체 인프라 상태 요약 (Pods, HPA, Service Health, CI/CD 현황)      |
| `/app/architecture` | Architecture   | 인프라 구조도 — 3탭 (전체 구조도 / 인프라 아키텍처 / 배포 파이프라인) |
| `/app/k8s`          | K8s Features   | HPA, Probe, Self-Healing, 배포 버전 직접 테스트                    |
| `/app/data`         | Data Layer     | MySQL Write/Read, Redis Cache Hit/Miss 비교 테스트                   |
| `/app/cicd`         | CI/CD Pipeline | Jenkins, ArgoCD 상태 확인 및 트리거                                  |

---

## 기능 명세

### 로그인 (`/`)

- 이름(필수) + 방문 목적(필수) 입력
- MySQL `visitors` 테이블에 INSERT (이름, 목적, 방문시각)
- 미입력 시 진입 불가 / 저장 완료 후 `/app/overview`로 이동
- 별도 회원가입, 인증 없음 — 순수 방문 기록 목적

### Architecture (`/app/architecture`)

- **탭 1 — 전체 구조도** : AWS, K8s, Data Layer, CI/CD 파이프라인 전체 흐름을 콤팩트하게 시각화
- **탭 2 — 인프라 아키텍처** : VPC CIDR, 서브넷, ALB 라우팅 규칙, K8s 노드 IP, Pod 배치 상세
- **탭 3 — 배포 파이프라인** : Jenkins 각 Stage, ECR, Config Repo, ArgoCD 흐름 상세
- 컴포넌트 클릭 시 상세 스펙(IP, Port, Resource 설정 등) 표시
- 데이터는 Static (코드에 직접 구성)

### K8s Features (`/app/k8s`)

1. **HPA 테스트** — 현재 Replicas, CPU% 표시 / `[부하 발생]`→ CPU 스파이크 → Scale-Out 확인 / Scale-Down (Stabilization Window 5분) / **CPU 사용률 실시간 Area 차트** (5초 간격, target 라인 표시)
2. **배포 버전 확인** — Frontend, Backend Deployment의 이미지 태그(Git SHA) 표시 / Rolling Update 진행 상태 (updated/ready/available) 실시간 표시
3. **로드밸런싱 테스트** — `/api/whoami` 12회 호출 → 요청을 처리한 Backend Pod별 분배 비율 시각화
4. **Probe 테스트** — Liveness, Readiness 현재 상태 표시 / 실패 유발 버튼 → Pod 재시작, Endpoint 제거 확인 / 정상 복구 버튼
5. **Self-Healing 테스트** — `[Pod 강제 삭제]` → ReplicaSet 자동 복구 확인 / 삭제 전, 후 Pod 이름 실시간 표시
6. **Pod 리소스 사용량** — metrics-server 기반 Pod별 CPU(m), Memory(Mi) 바 시각화
7. **K8s 이벤트 피드** — app namespace 최근 이벤트 (Killing → Scheduled → Started 등 K8s 동작 실시간 확인)

### Data Layer (`/app/data`)

1. **MySQL 테스트** — Write 1건, Read 전체, 대량 Insert 1,000건, 소요시간 표시 / `visitors` 테이블 실시간 조회
2. **Redis Cache 테스트** — Cache Miss(DB 직접) vs Hit(Redis) 응답속도 비교 / Recharts Bar 차트 시각화 / `[Cache 초기화]`로 Flush 후 Miss 상태 리셋
3. **캐시 키 상태** — `products::all` 키 존재 여부 + 남은 TTL 실시간 표시 (5초 갱신)
4. **방문 통계** — 방문 목적별 분포 Pie 차트 / 오늘, 전체 방문자 수

### CI/CD Pipeline (`/app/cicd`)

1. **Jenkins** — 마지막 빌드 번호, 결과, 소요시간 / `[빌드 트리거]` → 진행 상태 실시간 폴링
2. **ArgoCD** — Sync 상태 / `[Sync 트리거]` → 결과 표시 / 배포된 SHA vs 현재 SHA 비교
3. **파이프라인 시각화** — `Git Push → Jenkins Build → ECR Push → ArgoCD Sync → Deploy` 각 단계 완료 여부 표시
4. **배포 버전 비교** — 클러스터에 배포된 이미지 태그 vs ArgoCD Revision 비교 테이블 (IN SYNC / ROLLING UPDATE 상태 뱃지)

---

## DB 스키마

### visitors

| 컬럼         | 타입                     | 설명        |
| ------------ | ------------------------ | ----------- |
| `id`         | BIGINT PK AUTO_INCREMENT | 방문자 ID   |
| `name`       | VARCHAR(100)             | 방문자 이름 |
| `purpose`    | VARCHAR(255)             | 방문 목적   |
| `visited_at` | DATETIME                 | 방문 시각   |

### orders (MySQL 테스트용)

| 컬럼           | 타입                     | 설명      |
| -------------- | ------------------------ | --------- |
| `id`           | BIGINT PK AUTO_INCREMENT | 주문 ID   |
| `product_name` | VARCHAR(100)             | 상품명    |
| `quantity`     | INT                      | 수량      |
| `created_at`   | DATETIME                 | 주문 시각 |

### products (Redis Cache 테스트용)

| 컬럼    | 타입                     | 설명    |
| ------- | ------------------------ | ------- |
| `id`    | BIGINT PK AUTO_INCREMENT | 상품 ID |
| `name`  | VARCHAR(100)             | 상품명  |
| `price` | INT                      | 가격    |
| `stock` | INT                      | 재고    |

---

## API 명세

### 방문자

```
POST /api/visitors          방문자 기록 저장
GET  /api/visitors          방문자 전체 조회
GET  /api/visitors/stats    방문 통계 (총 방문 / 오늘 방문 / 목적별 집계)
```

### 주문 (MySQL 테스트)

```
POST /api/orders            주문 1건 INSERT
GET  /api/orders            전체 주문 조회
POST /api/orders/bulk       1,000건 대량 INSERT
```

### 상품 (Redis Cache 테스트)

```
GET    /api/products/db         상품 조회 (DB 직접 — Cache Miss)
GET    /api/products            상품 조회 (Spring Cache — 첫 호출 Miss, 이후 Hit)
DELETE /api/products/cache      Cache 초기화 (Redis Flush)
GET    /api/products/cache/info 캐시 키 상태 조회 (존재 여부 + TTL)
```

### K8s

```
GET  /api/infra/nodes         Node 상태 조회
GET  /api/infra/pods          Pod 전체 현황 조회
GET  /api/infra/hpa           HPA 상태 조회
GET  /api/infra/deployments   Deployment 배포 버전(이미지 태그), Rolling Update 상태
GET  /api/infra/events        K8s Event 목록 (app namespace, 최신순)
GET  /api/infra/metrics       Pod별 CPU/Memory 사용량 (metrics-server)
POST /api/infra/pods/delete   Pod 강제 삭제 (Self-Healing 테스트)
POST /api/infra/load/start    CPU 부하 발생 (HPA 트리거)
POST /api/infra/load/stop     CPU 부하 중단
GET  /api/infra/load/status   CPU 부하 상태 조회
```

### Probe 제어

```
POST /api/test/probe/liveness/fail    Liveness 실패 모드 ON  (/healthz → 500)
POST /api/test/probe/liveness/pass    Liveness 정상 복구    (/healthz → 200)
POST /api/test/probe/readiness/fail   Readiness 실패 모드 ON (/readyz  → 503)
POST /api/test/probe/readiness/pass   Readiness 정상 복구   (/readyz  → 200)
GET  /api/test/probe/status           현재 Probe 상태 조회
```

### CI/CD

```
GET  /api/pipeline/jenkins         Jenkins 마지막 빌드 상태 조회
POST /api/pipeline/jenkins/trigger Jenkins 빌드 트리거
GET  /api/pipeline/argocd          ArgoCD Sync 상태 조회
POST /api/pipeline/argocd/sync     ArgoCD Sync 트리거
```

### System

```
GET /healthz      Liveness Probe
GET /readyz       Readiness Probe
GET /api/whoami   요청 처리 Pod 정보 (Pod 이름, IP, uptime — 로드밸런싱 시연용)
```

---

## 로컬 실행 (docker-compose)

```bash
# 전체 실행 (Frontend, Backend, MySQL, Redis)
docker-compose up -d

# 로그 확인
docker-compose logs -f backend

# 접속
# Frontend  : http://localhost:3000
# Swagger   : http://localhost:8080/swagger-ui.html
```

### Spring Profile

| 프로파일 | 환경           | K8s API                |
| -------- | -------------- | ---------------------- |
| `local`  | docker-compose | Mock 데이터            |
| `prod`   | K8s 배포       | 실제 K8s API (Fabric8) |

### 로컬 검증 항목

- 로그인 → `visitors` DB 저장 확인
- MySQL Write / Read / 대량 Insert 동작 확인
- Redis Cache Hit / Miss / Flush 동작 확인
- 전체 페이지 UI 및 API 동작 확인
- K8s API 연동 항목은 로컬에서 Mock 데이터로 대체, K8s 배포 후 실제 연동

---

## 디렉토리 구조

```
app-repo/
├── README.md
├── Jenkinsfile                         # CI 파이프라인 정의
├── docker-compose.yml                  # 로컬 검증용
├── .gitignore
│
├── backend/
│   ├── Dockerfile                      # Multi-stage build
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/hyuk/demo/
│       │   ├── DemoApplication.java
│       │   ├── config/
│       │   │   └── AppConfig.java      # CORS, Redis, K8s Client, DataInit
│       │   ├── controller/
│       │   │   └── Controllers.java    # 전체 REST 컨트롤러
│       │   ├── entity/                 # Visitor, Order, Product
│       │   ├── repository/             # JPA Repository (3개)
│       │   └── service/                # 비즈니스 로직 (서비스 6개 + 예외 클래스)
│       └── resources/
│           ├── application.yml
│           ├── application-local.yml   # docker-compose 환경
│           └── application-prod.yml    # K8s 환경 (환경변수 주입)
│
└── frontend/
    ├── Dockerfile                      # Multi-stage build (node → nginx)
    ├── nginx.conf                      # /api/** proxy_pass → backend
    ├── package.json
    ├── public/index.html
    └── src/
        ├── App.js                      # 라우팅 정의
        ├── index.js
        ├── index.css                   # 전역 CSS (CSS Variables 기반)
        ├── api/index.js                # Axios API 클라이언트 (전체)
        ├── components/
        │   └── Layout.js               # 사이드바 레이아웃
        └── pages/
            ├── Login.js
            ├── Overview.js
            ├── Architecture.js
            ├── K8sFeatures.js
            ├── DataLayer.js
            └── CiCd.js
```
