# 현재 작업 중인 디렉터리의 절대 경로의 맨마지막 이름 추출
# 공통 태그 설정
locals {
  service_name = basename(path.cwd)

  common_tags = {
    Service = "Project1"
    Owner   = "Hyuk"
  }

  # ]... 형태를 사용해 merge() 개별인자로 받기.
  # module output으로 받은 개별 map을 하나로 합치기.
  worker_instance_ids = merge([
    for name, mod in module.worker_ec2 : mod.instance_ids_map
  ]...)
}

variable "vpc_cidr" {
  default     = "10.0.0.0/16"
  description = "vpc_cidr"
}

# 가용영역 지정 / a,c,d
variable "availability_zone" {
  description = "Seoul region availability_zone"
  default = [
    "ap-northeast-2a",
    "ap-northeast-2c",
    "ap-northeast-2d",
  ]
}

variable "key_name" {
  description = "SSH-Key Pair"
  type        = string
  default     = "hyuk-key"
}

variable "domain_name" {
  type    = string
  default = "hyuk-1610.com"
}

variable "web_app_port" {
  description = "worker service port"
  default     = 30080
}

variable "api_app_port" {
  description = "worker service port"
  default     = 30081
}

variable "jenkins_port" {
  description = "jenkins port"
  default     = 30001
}

variable "argocd_port" {
  description = "argocd port"
  default     = 30002
}

variable "grafana_port" {
  description = "argocd port"
  default     = 30300
}

variable "kibana_port" {
  description = "argocd port"
  default     = 30561
}
