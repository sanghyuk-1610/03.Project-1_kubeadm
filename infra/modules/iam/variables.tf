variable "policy_arns" {
  description = "역할에 연결한 IAM 정책 ARN 목록"
  type        = list(string)
  default     = []
}

variable "role_name" {
  description = "생성할 IAM 역할의 이름"
  type        = string
}
