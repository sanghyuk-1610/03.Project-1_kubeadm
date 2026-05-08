package com.hyuk.demo.service;

import io.fabric8.kubernetes.api.model.*;
import io.fabric8.kubernetes.api.model.autoscaling.v2.HorizontalPodAutoscaler;
import io.fabric8.kubernetes.client.KubernetesClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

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

    // ───── Mock 데이터 (local 모드) ─────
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
            nodes.add(m);
        }
        return nodes;
    }

    private List<Map<String, Object>> mockPods() {
        List<Map<String, Object>> pods = new ArrayList<>();
        String[][] data = {
            {"frontend-7d9f8b-xk2p1", "app", "Running", "10.244.1.10", "worker-01"},
            {"frontend-7d9f8b-mn4q2", "app", "Running", "10.244.2.11", "worker-02"},
            {"backend-6c8d9f-ab3r1", "app", "Running", "10.244.2.12", "worker-02"},
            {"backend-6c8d9f-cd5s2", "app", "Running", "10.244.3.13", "worker-03"},
            {"mysql-0",              "app", "Running", "10.244.1.14", "worker-01"},
            {"redis-0",              "app", "Running", "10.244.3.15", "worker-03"},
        };
        for (String[] d : data) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", d[0]); m.put("namespace", d[1]);
            m.put("status", d[2]); m.put("podIP", d[3]); m.put("nodeName", d[4]);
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
        return m;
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
