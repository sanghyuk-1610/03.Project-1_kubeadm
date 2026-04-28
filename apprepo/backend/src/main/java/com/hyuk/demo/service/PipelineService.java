package com.hyuk.demo.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
public class PipelineService {

    @Value("${app.mode:local}")
    private String appMode;

    @Value("${app.jenkins.url:}")
    private String jenkinsUrl;

    @Value("${app.jenkins.token:}")
    private String jenkinsToken;

    @Value("${app.argocd.url:}")
    private String argocdUrl;

    @Value("${app.argocd.token:}")
    private String argocdToken;

    private final RestTemplate restTemplate = new RestTemplate();

    // Jenkins 마지막 빌드 상태
    public Map<String, Object> getJenkinsBuildStatus() {
        if ("local".equals(appMode)) return mockJenkins();
        try {
            String url = jenkinsUrl + "/job/demo-app/lastBuild/api/json";
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + jenkinsToken);
            ResponseEntity<Map> res = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);
            Map body = res.getBody();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("number", body.get("number"));
            m.put("result", body.get("result"));
            m.put("duration", (int)((long)body.get("duration") / 1000) + "s");
            m.put("timestamp", body.get("timestamp"));
            m.put("url", body.get("url"));
            return m;
        } catch (Exception e) {
            log.error("Jenkins 조회 실패: {}", e.getMessage());
            return mockJenkins();
        }
    }

    // Jenkins 빌드 트리거
    public Map<String, Object> triggerJenkinsBuild() {
        if ("local".equals(appMode)) return Map.of("message", "[LOCAL] Jenkins 빌드 트리거 Mock");
        try {
            String url = jenkinsUrl + "/job/demo-app/build";
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + jenkinsToken);
            restTemplate.exchange(url, HttpMethod.POST, new HttpEntity<>(headers), Void.class);
            return Map.of("message", "Jenkins 빌드 트리거 성공");
        } catch (Exception e) {
            log.error("Jenkins 트리거 실패: {}", e.getMessage());
            return Map.of("error", e.getMessage());
        }
    }

    // ArgoCD Sync 상태
    public Map<String, Object> getArgoCDStatus() {
        if ("local".equals(appMode)) return mockArgoCD();
        try {
            String url = argocdUrl + "/api/v1/applications/demo-app";
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + argocdToken);
            ResponseEntity<Map> res = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);
            Map body = res.getBody();
            Map status = (Map) body.get("status");
            Map sync = (Map) status.get("sync");
            Map health = (Map) status.get("health");
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", body.get("metadata") != null ? ((Map)body.get("metadata")).get("name") : "demo-app");
            m.put("syncStatus", sync.get("status"));
            m.put("healthStatus", health.get("status"));
            m.put("revision", ((Map)sync.get("comparedTo")).get("source") != null
                ? ((Map)((Map)sync.get("comparedTo")).get("source")).get("targetRevision") : "HEAD");
            return m;
        } catch (Exception e) {
            log.error("ArgoCD 조회 실패: {}", e.getMessage());
            return mockArgoCD();
        }
    }

    // ArgoCD Sync 트리거
    public Map<String, Object> triggerArgoCDSync() {
        if ("local".equals(appMode)) return Map.of("message", "[LOCAL] ArgoCD Sync 트리거 Mock");
        try {
            String url = argocdUrl + "/api/v1/applications/demo-app/sync";
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + argocdToken);
            restTemplate.exchange(url, HttpMethod.POST, new HttpEntity<>(Map.of(), headers), Map.class);
            return Map.of("message", "ArgoCD Sync 트리거 성공");
        } catch (Exception e) {
            log.error("ArgoCD Sync 실패: {}", e.getMessage());
            return Map.of("error", e.getMessage());
        }
    }

    private Map<String, Object> mockJenkins() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("number", 42);
        m.put("result", "SUCCESS");
        m.put("duration", "3m 21s");
        m.put("timestamp", System.currentTimeMillis() - 3600000);
        m.put("url", jenkinsUrl + "/job/demo-app/42/");
        return m;
    }

    private Map<String, Object> mockArgoCD() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", "demo-app");
        m.put("syncStatus", "Synced");
        m.put("healthStatus", "Healthy");
        m.put("revision", "abc1234");
        return m;
    }
}
