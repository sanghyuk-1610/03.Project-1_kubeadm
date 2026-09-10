package com.hyuk.demo.service;

import io.fabric8.kubernetes.api.model.*;
import io.fabric8.kubernetes.api.model.apps.Deployment;
import io.fabric8.kubernetes.api.model.autoscaling.v2.HorizontalPodAutoscaler;
import io.fabric8.kubernetes.api.model.metrics.v1beta1.PodMetrics;
import io.fabric8.kubernetes.client.KubernetesClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class K8sService {

    private final KubernetesClient k8sClient;

    @Value("${app.mode:local}")
    private String appMode;

    // Node 목록 조회
    public List<Map<String, Object>> getNodes() {
        if ("local".equals(appMode)) return mockNodes();
        try {
            return k8sClient.nodes().list().getItems().stream().map(node -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("name", node.getMetadata().getName());
                m.put("role", getNodeRole(node));
                m.put("status", getNodeStatus(node));
                m.put("kubeletVersion", node.getStatus().getNodeInfo().getKubeletVersion());
                return m;
            }).collect(Collectors.toList());
        } catch (Exception e) {
            log.error("K8s Node 조회 실패: {}", e.getMessage());
            return mockNodes();
        }
    }

    // Pod 목록 조회
    public List<Map<String, Object>> getPods(String namespace) {
        if ("local".equals(appMode)) return mockPods();
        try {
            List<Pod> pods = namespace != null
                ? k8sClient.pods().inNamespace(namespace).list().getItems()
                : k8sClient.pods().inAnyNamespace().list().getItems();

            return pods.stream().map(pod -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("name", pod.getMetadata().getName());
                m.put("namespace", pod.getMetadata().getNamespace());
                m.put("status", pod.getStatus().getPhase());
                m.put("podIP", pod.getStatus().getPodIP());
                m.put("nodeName", pod.getSpec().getNodeName());
                m.put("image", pod.getSpec().getContainers().get(0).getImage());
                return m;
            }).collect(Collectors.toList());
        } catch (Exception e) {
            log.error("K8s Pod 조회 실패: {}", e.getMessage());
            return mockPods();
        }
    }

    // HPA 조회
    public Map<String, Object> getHpa(String namespace) {
        if ("local".equals(appMode)) return mockHpa();
        try {
            List<HorizontalPodAutoscaler> hpaList =
                k8sClient.autoscaling().v2().horizontalPodAutoscalers()
                    .inNamespace(namespace).list().getItems();

            if (hpaList.isEmpty()) return mockHpa();

            HorizontalPodAutoscaler hpa = hpaList.get(0);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", hpa.getMetadata().getName());
            m.put("minReplicas", hpa.getSpec().getMinReplicas());
            m.put("maxReplicas", hpa.getSpec().getMaxReplicas());
            m.put("currentReplicas", hpa.getStatus().getCurrentReplicas());
            m.put("desiredReplicas", hpa.getStatus().getDesiredReplicas());
            m.put("currentCpuPercent",
                hpa.getStatus().getCurrentMetrics() != null &&
                !hpa.getStatus().getCurrentMetrics().isEmpty()
                    ? hpa.getStatus().getCurrentMetrics().get(0).getResource().getCurrent().getAverageUtilization()
                    : 0);
            m.put("targetCpuPercent", 60);
            return m;
        } catch (Exception e) {
            log.error("HPA 조회 실패: {}", e.getMessage());
            return mockHpa();
        }
    }

    // Pod 강제 삭제 (Self-Healing 테스트)
    public Map<String, Object> deletePod(String namespace, String podName) {
        if ("local".equals(appMode)) {
            return Map.of("deleted", podName, "message", "[LOCAL] Mock 삭제 완료");
        }
        try {
            k8sClient.pods().inNamespace(namespace).withName(podName).delete();
            return Map.of("deleted", podName, "message", "Pod 삭제 완료. ReplicaSet이 자동 복구합니다.");
        } catch (Exception e) {
            log.error("Pod 삭제 실패: {}", e.getMessage());
            return Map.of("error", e.getMessage());
        }
    }

    // Deployment 배포 버전 / Rolling Update 상태 조회
    public List<Map<String, Object>> getDeployments(String namespace) {
        if ("local".equals(appMode)) return mockDeployments();
        try {
            return k8sClient.apps().deployments().inNamespace(namespace).list().getItems()
                .stream().map(dep -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    int desired = dep.getSpec().getReplicas() != null ? dep.getSpec().getReplicas() : 0;
                    int updated = dep.getStatus().getUpdatedReplicas() != null ? dep.getStatus().getUpdatedReplicas() : 0;
                    int ready = dep.getStatus().getReadyReplicas() != null ? dep.getStatus().getReadyReplicas() : 0;
                    int available = dep.getStatus().getAvailableReplicas() != null ? dep.getStatus().getAvailableReplicas() : 0;
                    String image = dep.getSpec().getTemplate().getSpec().getContainers().get(0).getImage();
                    m.put("name", dep.getMetadata().getName());
                    m.put("image", image);
                    m.put("imageTag", image.contains(":") ? image.substring(image.lastIndexOf(':') + 1) : "latest");
                    m.put("desired", desired);
                    m.put("updated", updated);
                    m.put("ready", ready);
                    m.put("available", available);
                    m.put("rollingUpdate", updated < desired || ready < desired);
                    return m;
                }).collect(Collectors.toList());
        } catch (Exception e) {
            log.error("Deployment 조회 실패: {}", e.getMessage());
            return mockDeployments();
        }
    }

    // K8s Event 조회 (Self-Healing / Probe 테스트 실시간 확인용)
    public List<Map<String, Object>> getEvents(String namespace, int limit) {
        if ("local".equals(appMode)) return mockEvents();
        try {
            return k8sClient.v1().events().inNamespace(namespace).list().getItems().stream()
                .sorted(Comparator.comparing(
                    (Event ev) -> ev.getLastTimestamp() != null
                        ? ev.getLastTimestamp()
                        : ev.getMetadata().getCreationTimestamp(),
                    Comparator.nullsFirst(Comparator.naturalOrder())).reversed())
                .limit(limit)
                .map(ev -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("type", ev.getType());
                    m.put("reason", ev.getReason());
                    m.put("object", ev.getInvolvedObject().getKind() + "/" + ev.getInvolvedObject().getName());
                    m.put("message", ev.getMessage());
                    m.put("timestamp", ev.getLastTimestamp() != null
                        ? ev.getLastTimestamp()
                        : ev.getMetadata().getCreationTimestamp());
                    m.put("count", ev.getCount());
                    return m;
                }).collect(Collectors.toList());
        } catch (Exception e) {
            log.error("Event 조회 실패: {}", e.getMessage());
            return mockEvents();
        }
    }

    // Pod별 CPU / Memory 사용량 (metrics-server)
    public List<Map<String, Object>> getPodMetrics(String namespace) {
        if ("local".equals(appMode)) return mockPodMetrics();
        try {
            List<PodMetrics> metrics = k8sClient.top().pods().metrics(namespace).getItems();
            return metrics.stream().map(pm -> {
                Map<String, Object> m = new LinkedHashMap<>();
                long cpuMilli = 0;
                long memoryMi = 0;
                for (var c : pm.getContainers()) {
                    Quantity cpu = c.getUsage().get("cpu");
                    Quantity mem = c.getUsage().get("memory");
                    if (cpu != null)
                        cpuMilli += Quantity.getAmountInBytes(cpu).multiply(BigDecimal.valueOf(1000)).longValue();
                    if (mem != null)
                        memoryMi += Quantity.getAmountInBytes(mem).divide(BigDecimal.valueOf(1024 * 1024), 0, java.math.RoundingMode.HALF_UP).longValue();
                }
                m.put("podName", pm.getMetadata().getName());
                m.put("cpuMilli", cpuMilli);
                m.put("memoryMi", memoryMi);
                return m;
            }).collect(Collectors.toList());
        } catch (Exception e) {
            log.error("Pod Metrics 조회 실패 (metrics-server 확인): {}", e.getMessage());
            return mockPodMetrics();
        }
    }

    // ───── Mock 데이터 ─────
    // local 모드 + prod에서 K8s API 호출 실패(RBAC 미설정 등) 시 폴백으로 사용된다.
    // 모든 항목에 mock=true 를 넣어 UI가 실제 데이터와 구분할 수 있게 한다.
    private List<Map<String, Object>> mockNodes() {
        List<Map<String, Object>> nodes = new ArrayList<>();
        String[] names = {"master-node", "worker-01", "worker-02", "worker-03", "mgmt-node"};
        String[] roles = {"Control Plane", "Worker", "Worker", "Worker", "Management"};
        for (int i = 0; i < names.length; i++) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", names[i]);
            m.put("role", roles[i]);
            m.put("status", "Ready");
            m.put("kubeletVersion", "v1.30.0");
            m.put("mock", true);
            nodes.add(m);
        }
        return nodes;
    }

    private List<Map<String, Object>> mockPods() {
        List<Map<String, Object>> pods = new ArrayList<>();
        String[][] data = {
            // Pod IP는 Calico 대역(kubeadm --pod-network-cidr=192.168.0.0/16) 기준
            {"frontend-7d9f8b-xk2p1", "app", "Running", "192.168.135.10", "worker-01"},
            {"frontend-7d9f8b-mn4q2", "app", "Running", "192.168.21.11", "worker-02"},
            {"backend-6c8d9f-ab3r1", "app", "Running", "192.168.21.12", "worker-02"},
            {"backend-6c8d9f-cd5s2", "app", "Running", "192.168.194.13", "worker-03"},
            {"mysql-0",              "app", "Running", "192.168.135.14", "worker-01"},
            {"redis-0",              "app", "Running", "192.168.194.15", "worker-03"},
        };
        for (String[] d : data) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", d[0]); m.put("namespace", d[1]);
            m.put("status", d[2]); m.put("podIP", d[3]); m.put("nodeName", d[4]);
            m.put("mock", true);
            pods.add(m);
        }
        return pods;
    }

    private Map<String, Object> mockHpa() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", "backend-hpa");
        m.put("minReplicas", 2);
        m.put("maxReplicas", 10);
        m.put("currentReplicas", 2);
        m.put("desiredReplicas", 2);
        m.put("currentCpuPercent", 23);
        m.put("targetCpuPercent", 60);
        m.put("mock", true);
        return m;
    }

    private List<Map<String, Object>> mockDeployments() {
        List<Map<String, Object>> list = new ArrayList<>();
        String[][] data = {
            {"frontend", "159607424416.dkr.ecr.ap-northeast-2.amazonaws.com/frontend:a1b2c3d", "a1b2c3d", "2"},
            {"backend",  "159607424416.dkr.ecr.ap-northeast-2.amazonaws.com/backend:a1b2c3d",  "a1b2c3d", "2"},
        };
        for (String[] d : data) {
            Map<String, Object> m = new LinkedHashMap<>();
            int replicas = Integer.parseInt(d[3]);
            m.put("name", d[0]);
            m.put("image", d[1]);
            m.put("imageTag", d[2]);
            m.put("desired", replicas);
            m.put("updated", replicas);
            m.put("ready", replicas);
            m.put("available", replicas);
            m.put("rollingUpdate", false);
            m.put("mock", true);
            list.add(m);
        }
        return list;
    }

    private List<Map<String, Object>> mockEvents() {
        List<Map<String, Object>> list = new ArrayList<>();
        String now = java.time.OffsetDateTime.now().toString();
        String[][] data = {
            {"Normal",  "Scheduled",         "Pod/backend-6c8d9f-ab3r1",  "Successfully assigned app/backend-6c8d9f-ab3r1 to worker-02"},
            {"Normal",  "Pulled",            "Pod/backend-6c8d9f-ab3r1",  "Container image already present on machine"},
            {"Normal",  "Started",           "Pod/backend-6c8d9f-ab3r1",  "Started container backend"},
            {"Normal",  "SuccessfulCreate",  "ReplicaSet/backend-6c8d9f", "Created pod: backend-6c8d9f-ab3r1"},
            {"Warning", "Unhealthy",         "Pod/backend-6c8d9f-cd5s2",  "Liveness probe failed: HTTP probe failed with statuscode: 500"},
            {"Normal",  "Killing",           "Pod/backend-6c8d9f-cd5s2",  "Container backend failed liveness probe, will be restarted"},
        };
        for (String[] d : data) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("type", d[0]);
            m.put("reason", d[1]);
            m.put("object", d[2]);
            m.put("message", d[3]);
            m.put("timestamp", now);
            m.put("count", 1);
            m.put("mock", true);
            list.add(m);
        }
        return list;
    }

    private List<Map<String, Object>> mockPodMetrics() {
        List<Map<String, Object>> list = new ArrayList<>();
        Random rand = new Random();
        String[][] data = {
            {"frontend-7d9f8b-xk2p1", "15", "45"},
            {"frontend-7d9f8b-mn4q2", "12", "42"},
            {"backend-6c8d9f-ab3r1",  "120", "480"},
            {"backend-6c8d9f-cd5s2",  "95", "455"},
            {"mysql-0",               "60", "420"},
            {"redis-0",               "8", "35"},
        };
        for (String[] d : data) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("podName", d[0]);
            m.put("cpuMilli", Integer.parseInt(d[1]) + rand.nextInt(10));
            m.put("memoryMi", Integer.parseInt(d[2]) + rand.nextInt(20));
            m.put("mock", true);
            list.add(m);
        }
        return list;
    }

    private String getNodeRole(Node node) {
        Map<String, String> labels = node.getMetadata().getLabels();
        if (labels.containsKey("node-role.kubernetes.io/control-plane")) return "Control Plane";
        if (labels.containsKey("role") && "mgmt".equals(labels.get("role"))) return "Management";
        return "Worker";
    }

    private String getNodeStatus(Node node) {
        return node.getStatus().getConditions().stream()
            .filter(c -> "Ready".equals(c.getType()))
            .map(c -> "True".equals(c.getStatus()) ? "Ready" : "NotReady")
            .findFirst().orElse("Unknown");
    }
}
