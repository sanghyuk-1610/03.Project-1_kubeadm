#!/usr/bin/env bash
# kube-prometheus-stack 설치 (Prometheus, Grafana, Alertmanager -> mgmt 노드)
set -e
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
kubectl create namespace monitoring
helm install my-prometheus prometheus-community/kube-prometheus-stack \
  -n monitoring \
  -f monitor-values.yaml
kubectl apply -f backend-servicemonitor.yaml
