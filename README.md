# PROJECT-1

### Project1 시나리오 Infra 명세서

- 추가 예정 사항
    
    Observability를 위한 별도 target group 및 도메인
    

---

1. **Project Overview**
- **프로젝트 명 :** Enterprise 3-Tier Architecture 및 Full-Cycle 자동화
- **시나리오 :** 대규모 트래픽을 처리하는 이커머스 서비스 구축
    - 사용자는 Web으로 접속하여 상품 주문
    - 주문 정보는 API를 통해 DB에 저장되고, 자주 조회되는 상품은 Cache(Redis)에 저장
    - 개발 코드 Push시, 자동 배포
- **소요 기간** : ?
- **소모 비용 : ?**

1. **AWS Infra Resource 명세(Terraform 구성)**
- 고가용성(HA) 확보를 위해 멀티 AZ를 필수 조건으로 진행
    - **A. Network Layer(VPC & Subnet)**
        - **Region** : `ap-northeast-2`
        - **VPC :**
            - CIDR : `10.0.0.0/16`
            - DNS Hostname/Support : `Enable`
        - **Availability Zones (AZ) :** 3개 사용(`ap-northeast-2a`, `ap-northeast-2c`, `ap-northeast-2d`)
        - **Subnets (각 3개) :**
            1. **Public Subnet AZ a & AZ c & AZ d :** (CIDR : `10.0.1.0/24`, `10.0.2.0/24`, `10.0.3.0/24`)
                - 용도 : ALB, BastionHost, NAT Gateway
                - `MapPublicIpOnLaunch` : True
            2. **Private Subnet AZ a & AZ c & AZ d :** (CIDR : `10.0.10.0/24`, `10.0.20.0/24`, `10.0.30.0/24`)
                - 용도 : K8s Master Node, K8s Worker Nodes (외부 접근 차단)
                - Routing Table :
                    - 각 Private Subnet이 본인 **AZ**의 **Nat Gateway**를 통해 인터넷으로 나가도록 Routing Table 분리
        - **Gateways :**
            - **Internet Gateway (IGW) :** 1개 (Public Subnet 라우팅용)
            - **NAT Gateway : 3**개 (각 Public Subnet에 1개씩 위치, Private Subnet이 인터넷으로 나가는 통로)
    - **B. Computer Layer(EC2)**
        - **OS** : Ubuntn 22.04 LTS (권장)
        - **Bastion Host :**
            - 수량 : 1대 (Public Subnet)
            - Type : `t3.micro`
            - Key Pair : 필수
        - **K8s Master Node :**
            - 수량 : 1대 (Private Subnet에 위치, Bastion 통해서 접근)
            - Type : `t3.medium`
        - **K8s Worker Nodes :**
            - 수량 : 3대 (Private Subnet 가용 영역별 분산 배치)
            - Type : `t3.large`
                - Java 기반 App과 DB를 실행하기에는 `t3.medium` 은 사양이 부족할 수 있음
    - **C. Load Balancer(ALB)**
        - **Type :** Application Load Balancer (Internet-facing)
        - **Subnets :** Public Subnet 전부 지정(3개의 가용영역으로 분산)
        - **위치 :** Public Subnet 2곳 지정
        - **Listener :**
            - Port 80 (HTTP)
            - Port 443 (HTTPS)
        - **Target Group 1(WEB) :**
            - Type : **Instance** (Worker Node의 ID로 연결)
            - Port : **30080**
            - path : `/`
            - Health Check Path : `/`  or `/healthz`
        - **Target Group 2(API) :**
            - Type : **Instance** (Worker Node의 ID로 연결)
            - Port : **30081**
            - path : `/api/*`
            - Health Check Path : `/`  or `/healthz`
    - **D. Security Group**
        1. **ALB SG** : Inbound `80` (0.0.0.0/0)
        2. **Bastion SG** : Inbound `22` (관리자 IP Only)
        3. **K8s Node SG (Master & Worker 공용 혹은 분리)** : 
            - Inbound `22` : from **Bastion SG(**Bastion에서만 SSH 접근 허용**)**
            - Inbound `All Traffic` (Self) : Node끼리의 통신(Pod Network) 허용
            - Inbound `30000-32767` : from **ALB SG** (ALB를 통해서만 서비스 접근 허용)
    - **E. IAM Role & Instance Profile**
        - Worker Node가 ECR에서 이미지를 `pull`  할 수 있도록 역할 부여
            - ECR 관련
            - Storage 관련

1. **Application 및 K8s Architecture**
- Infra 위에 올라갈 소프트웨어 논리 구조
    - **A. 3-Tier Micro services Structure**
        1. **Frontend (Web) :** 
            - **Tech** : React (Nginx Container)
            - **K8s Object** : `Deployment` (Replicas : 2)
            - **Service :** `NodePort` ****(ALB와 연결됨, Port : 30080)
            - **특징 :** 사용자 브라우저와 직접 통신, API 서버로 AJAX 요청
        2. **Backend (API) :** 
            - **Tech** : Spring Boot (Java)
            - **K8s Object** : `Deployment` (Replicas : 2)
            - **Service : `NodePort`** (ALB와 연결됨, Port : 30081)
            - **특징 :** 비즈니스 로직 처리, DB/Redis 접속, HPA(AutoScaling) 적용 대상
        3. **Data Store (DB & Cache) :** 
            - **Tech** : MySQL 8.0 & Redis 7
            - **K8s Object** : `StatefulSet` (Replicas : 2)
            - **Service :** `Headless Service` ****(DNS Domain 제공)
            - **특징 :**
                - **Storage :** `PVC` +`PV` **(**EBS 연동)를 통해 데이터 영구 보존
    - **B. CI/CD Pipeline Architecture**
        - **Jenkins (CI) :**
            - 위치 : K8s Cluster 내부 Pod로 실행
            - 역할 : Git Pull →Test → Build → Docker Push → Manifest Update(Config Repo)
        - **ArgoCD (CD) :**
            - 위치 : K8s Cluster 내부 Pod
            - 역할 : Config Repo의 변경 사항을 감지하여 K8s Cluster에 배포(Sync)
    - **C. Observability (감시 체계)**
        - **Prometheus** : Cluster Node 및 Pod Metric 수집
        - **Grafana :** 수집된 데이터를 대시보드로 시각화
        - **EFK Stack :**
            - **Elasticsearch :** Log 저장소 (StatefulSet으로 배포)
            - **Fluentd/Fluentbit :** Log 수집기 (DaemonSet으로 모든 Node에 배포)
            - **Kibana :** 시각화 대시보드 (Deployment로 배포)
    
1. 전체 트래픽 흐름 (Traffic Flow)
- 사용자가 내가 설정할 도메인(e.g. `www.shop-master.com`)에 접속했을때의 흐름
    1. **User** -> `www.shop-master.com` 접속 -> **ALB** -> **TG-Web(30080)** -> **Frontend Pod**
    2. **Frontend Pod** -> `index.html, app.js` 반환 -> **User 브라우저**에서 실행
    3. **User 브라우저**가 로그인 버튼 클릭 -> `shop.com/api/login` 요청
    4. **ALB** (Path `/api/*` 감지) -> **TG-API(30081)** -> **Worker Node** -> **Backend Service** -> **Backend Pod**
    5. **Backend Pod** -> **DB** 조회 후 응답

### [Enterprise 3-Tier MSA 아키텍처 및 Full-Cycle 자동화]

이 프로젝트의 목표는 단순한 배포를 넘어, **고가용성(High Availability) 및 장애 복구(DR) 능력을 갖춘 표준 인프라**를 완성하는 것.

- **프로젝트 시나리오:** 대규모 트래픽이 발생하는 '이커머스 플랫폼'의 k8s기반 아키텍쳐 구축.

- **프로젝트 범위 (설계-구축-심화-고도화):**
    1. **IaC 기반 인프라 구축:** Terraform으로 VPC, Subnet, ALB, EKS(또는 EC2 기반 K8s)를 코드로 프로비저닝.
    2. **Full GitOps Pipeline:** Jenkins(CI)와 ArgoCD(CD)를 연동하여 코드 수정부터 배포까지 100% 자동화.
    3. **운영 안정성 고도화:** HPA(Auto Scaling) 최적화, Pod Topology Spread(고가용성 배치), PDB(안정적 배포 보장) 설정.
    4. **Full-Stack 모니터링:** Prometheus/Grafana를 통한 메트릭 시각화 및 Loki/Fluentbit를 이용한 중앙 집중형 로그 관리 시스템 구축.
    5. **부하 테스트 및 튜닝:** Locust 등을 활용해 트래픽 부하를 가하고, 병목 현상을 찾아 인프라 파라미터 최적화.
