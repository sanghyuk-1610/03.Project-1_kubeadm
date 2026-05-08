# Infrastructure Live Demo Dashboard

Enterprise 3-Tier DevOps 프로젝트 실습용 Demo Application

## 로컬 실행 (docker-compose)

```bash
# 전체 실행
docker-compose up -d

# 로그 확인
docker-compose logs -f backend

# 접속
# Frontend : http://localhost:3000
# Backend Swagger : http://localhost:8080/swagger-ui.html
```

## 프로파일

| 프로파일 | 환경 | K8s API |
|---------|------|---------|
| `local` | docker-compose | Mock 데이터 |
| `prod`  | K8s 배포 | 실제 K8s API |

## 디렉토리 구조

```
demo-app/
├── backend/                  # Spring Boot
│   ├── src/main/java/com/hyuk/demo/
│   │   ├── controller/       # REST Controller
│   │   ├── service/          # 비즈니스 로직
│   │   ├── entity/           # JPA Entity
│   │   ├── repository/       # Spring Data JPA
│   │   └── config/           # CORS, Redis, K8s Client
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   ├── application-local.yml
│   │   └── application-prod.yml
│   └── Dockerfile
├── frontend/                 # React
│   ├── src/
│   │   ├── api/              # Axios API 클라이언트
│   │   ├── pages/            # 페이지 컴포넌트
│   │   └── components/       # 공통 컴포넌트
│   ├── public/
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml        # 로컬 검증용
├── Jenkinsfile               # CI 파이프라인
└── .gitignore
```

## 페이지

| 경로 | 설명 |
|------|------|
| `/` | 로그인 (방문자 기록) |
| `/app/architecture` | AWS 인프라 & K8s 구조도 |
| `/app/k8s` | HPA / Probe / Self-Healing 테스트 |
| `/app/data` | MySQL / Redis Cache 테스트 |
| `/app/cicd` | Jenkins / ArgoCD 상태 & 트리거 |

## 주요 API

```
GET  /healthz                      # Liveness Probe
GET  /readyz                       # Readiness Probe
POST /api/visitors                 # 방문자 등록
POST /api/orders                   # 주문 생성 (MySQL Write)
GET  /api/products                 # 상품 조회 (Redis Cache)
GET  /api/infra/nodes              # K8s Node 상태
GET  /api/infra/hpa                # HPA 상태
POST /api/infra/load/start         # CPU 부하 발생 (HPA 트리거)
POST /api/test/probe/liveness/fail # Liveness 실패 시뮬레이션
```
