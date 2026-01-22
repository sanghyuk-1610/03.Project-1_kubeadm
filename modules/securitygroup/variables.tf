# variable "name" {
#   description = "Name of the security group"
#   type        = string
# }

# variable "vpc_id" {
#   description = "VPC ID for the security group"
#   type        = string
# }

# variable "description" {
#   description = "Description for the security group"
#   type        = string
#   default     = null
# }

# # CIDR 기반의 인바운드 규칙 목록
# variable "ingress_rules" {
#   description = "List of ingress rules with CIDR blocks"
#   type = list(object({
#     from_port   = number
#     to_port     = number
#     protocol    = string
#     cidr_blocks = list(string)
#     description = optional(string, "")
#   }))
#   default = []
# }

# # 다른 보안그룹 소스 기반의 인바운드 규칙 목록
# variable "ingress_with_source_security_group_id" {
#   description = "List of ingress rules with a source security group ID"
#   type = list(object({
#     from_port                = number
#     to_port                  = number
#     protocol                 = string
#     source_security_group_id = string
#     description              = optional(string, "")
#   }))
#   default = []
# }

# # CIDR 기반의 아웃바운드 규칙 목록
# variable "egress_rules" {
#   description = "List of egress rules with CIDR blocks"
#   type = list(object({
#     from_port   = number
#     to_port     = number
#     protocol    = string
#     cidr_blocks = list(string)
#     description = optional(string, "")
#   }))
#   # 기본값으로 모든 아웃바운드 트래픽 허용
#   default = [{
#     from_port   = 0
#     to_port     = 0
#     protocol    = "-1"
#     cidr_blocks = ["0.0.0.0/0"]
#     description = "Allow all outbound traffic"
#   }]
# }

# variable "tags" {
#   type    = map(string)
#   default = {}
# }
