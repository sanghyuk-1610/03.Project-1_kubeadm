# 현재 작업 중인 디렉터리의 절대 경로의 맨마지막 이름 추출
# 공통 태그 설정
locals {
  service_name = basename(path.cwd)

  common_tags = {
    Service = "Project1"
    Owner   = "Hyuk"
  }

  # module에서 object 형태로 output하는걸 list로 평탄화
  worker_instance_ids = flatten([
    for k, v in module.worker_ec2 : v.instance_ids
  ])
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

variable "web_app_port" {
  description = "worker service port"
  default     = 30080
}

variable "api_app_port" {
  description = "worker service port"
  default     = 30081
}
