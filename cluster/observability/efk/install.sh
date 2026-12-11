#!/usr/bin/env bash
# Elasticsearch + Fluent Bit + Kibana 설치 (logging 네임스페이스)
set -e
helm repo add elastic https://helm.elastic.co
helm repo add fluent https://fluent.github.io/helm-charts
helm repo update
kubectl create namespace logging
helm install elasticsearch elastic/elasticsearch -n logging -f elastic-values.yaml --version 7.17.3
helm install fluent-bit fluent/fluent-bit -n logging -f fluentbit-values.yaml --version 0.58.2
helm install kibana elastic/kibana -n logging -f kibana-values.yaml --version 7.17.3
