# 현재 작업 중인 디렉터리의 절대 경로의 맨마지막 이름 추출
# 공통 태그 설정
locals {
  service_name = basename(path.cwd)

  common_tags = {
    Service = "Project1"
    Owner   = "Hyuk"
  }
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

# variable "key_name" {
#   description = "SSH-Key Pair"
#   type        = string
#   default     = "hyuk-key"
# }

# variable "region" {
#   description = "AWS Region"
#   default     = "ap-northeast-2"
# }

# locals {
#   service_name = element(split("/", path.cwd), length(split("/", path.cwd)) - 1)
# }


# variable "worker_count" {
#   description = "worker ec2"
#   default     = 2
# }

# variable "vpc_cidr" {
#   default = "10.0.0.0/16"
# }

# variable "availability_zone" {
#   description = "Seoul region availability_zone"
#   default = [
#     "ap-northeast-2a",
#     "ap-northeast-2b",
#     "ap-northeast-2c",
#   ]
# }

# variable "master_instance_type" {
#   default = "t3.small"
# }

# variable "worker_instance_type" {
#   default = "t3.small"
# }

# variable "ebs_size" {
#   default = 30
# }

