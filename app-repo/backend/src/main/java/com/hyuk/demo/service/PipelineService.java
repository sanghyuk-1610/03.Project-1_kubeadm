package com.hyuk.demo.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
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

    @Value("${app.jenkins.user:admin}")
    private String jenkinsUser;

    @Value("${app.jenkins.token:}")
    private String jenkinsToken;

    // Jenkins Job 이름 — 실제 Job 명이 바뀌면 환경변수로 교체 (재빌드 불필요)
    @Value("${app.jenkins.job:sanghyuk-app}")
    private String jenkinsJob;

    @Value("${app.argocd.url:}")
    private String argocdUrl;

    @Value("${app.argocd.token:}")
    private String argocdToken;

    // ArgoCD Application 이름 — config-repo/argocd/application.yaml 의 metadata.name
    @Value("${app.argocd.app:project1-prod-app}")
    private String argocdApp;

    private final RestTemplate restTemplate = new RestTemplate();

    // Jenkins 인증 헤더
    // Jenkins는 Bearer 스킴을 인식하지 못함 → API 토큰은 반드시 Basic (user:token)으로 보내야 함.
    // Bearer로 보내면 익명 요청으로 처리되어 POST 시 "No valid crumb" 403이 발생함.
    private HttpHeaders jenkinsHeaders() {
        HttpHeaders headers = new HttpHeaders();
        String basic = Base64.getEncoder()
            .encodeToString((jenkinsUser + ":" + jenkinsToken).getBytes(StandardCharsets.UTF_8));
        headers.set("Authorization", "Basic " + basic);
        return headers;
    }

    // CSRF crumb 조회 후 헤더에 주입 (best-effort)
    // API 토큰 + Basic 인증이면 Jenkins가 crumb을 면제하지만,
    // 토큰 대신 계정 비밀번호가 들어온 경우를 대비해 crumb도 함께 실어 보냄.
    private void addCrumb(HttpHeaders headers) {
        try {
            String url = jenkinsUrl + "/crumbIssuer/api/json";
            ResponseEntity<Map> res = restTemplate.exchange(
                url, HttpMethod.GET, new HttpEntity<>(jenkinsHeaders()), Map.class);
            Map body = res.getBody();
            if (body != null && body.get("crumb") != null) {
                headers.set((String) body.get("crumbRequestField"), (String) body.get("crumb"));
            }
        } catch (Exception e) {
            // CSRF 보호가 꺼져 있으면 404 — 무시하고 진행
            log.debug("Jenkins crumb 조회 생략: {}", e.getMessage());
        }
    }

    // Jenkins 마지막 빌드 상태
    public Map<String, Object> getJenkinsBuildStatus() {
        if ("local".equals(appMode)) return mockJenkins();
        try {
            String url = jenkinsUrl + "/job/" + jenkinsJob + "/lastBuild/api/json";
            ResponseEntity<Map> res = restTemplate.exchange(
                url, HttpMethod.GET, new HttpEntity<>(jenkinsHeaders()), Map.class);
            Map body = res.getBody();
            Map<String, Object> m = new LinkedHashMap<>();
            // duration은 Jackson이 int 범위면 Integer로 매핑하므로 (long) 직접 캐스팅 시
            // ClassCastException이 발생한다. Number로 받아서 longValue()로 변환할 것.
            Number duration = (Number) body.get("duration");
            // 빌드 진행 중에는 result가 null, duration이 0으로 내려온다
            Object result = body.get("result");
            m.put("number", body.get("number"));
            m.put("result", result != null ? result : "RUNNING");
            m.put("duration", (duration != null ? duration.longValue() / 1000 : 0) + "s");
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
            String url = jenkinsUrl + "/job/" + jenkinsJob + "/build";
            HttpHeaders headers = jenkinsHeaders();
            addCrumb(headers);
            restTemplate.exchange(url, HttpMethod.POST, new HttpEntity<>(headers), Void.class);
            return Map.of("message", "Jenkins 빌드 트리거 성공");
        } catch (Exception e) {
            log.error("Jenkins 트리거 실패: {}", e.getMessage());
            throw new PipelineException("Jenkins 빌드 트리거 실패: " + e.getMessage(), e);
        }
    }

    // ArgoCD Sync 상태
    public Map<String, Object> getArgoCDStatus() {
        if ("local".equals(appMode)) return mockArgoCD();
        try {
            String url = argocdUrl + "/api/v1/applications/" + argocdApp;
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + argocdToken);
            ResponseEntity<Map> res = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);
            Map body = res.getBody();
            Map status = (Map) body.get("status");
            Map sync = (Map) status.get("sync");
            Map health = (Map) status.get("health");
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", body.get("metadata") != null ? ((Map)body.get("metadata")).get("name") : argocdApp);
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
            String url = argocdUrl + "/api/v1/applications/" + argocdApp + "/sync";
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + argocdToken);
            restTemplate.exchange(url, HttpMethod.POST, new HttpEntity<>(Map.of(), headers), Map.class);
            return Map.of("message", "ArgoCD Sync 트리거 성공");
        } catch (Exception e) {
            log.error("ArgoCD Sync 실패: {}", e.getMessage());
            throw new PipelineException("ArgoCD Sync 트리거 실패: " + e.getMessage(), e);
        }
    }

    // mock: true — 실제 API 응답이 아니라 Mock 데이터임을 UI에서 구분하기 위한 플래그
    private Map<String, Object> mockJenkins() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("number", 42);
        m.put("result", "SUCCESS");
        m.put("duration", "3m 21s");
        m.put("timestamp", System.currentTimeMillis() - 3600000);
        m.put("url", jenkinsUrl + "/job/" + jenkinsJob + "/42/");
        m.put("mock", true);
        return m;
    }

    private Map<String, Object> mockArgoCD() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", argocdApp);
        m.put("syncStatus", "Synced");
        m.put("healthStatus", "Healthy");
        m.put("revision", "abc1234");
        m.put("mock", true);
        return m;
    }
}
