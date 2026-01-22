# resource "aws_security_group" "this" {
#   name        = var.name
#   description = var.description
#   vpc_id      = var.vpc_id

#   # CIDR 기반 인바운드 규칙 동적 생성
#   dynamic "ingress" {
#     for_each = var.ingress_rules
#     content {
#       from_port   = ingress.value.from_port
#       to_port     = ingress.value.to_port
#       protocol    = ingress.value.protocol
#       cidr_blocks = ingress.value.cidr_blocks
#       description = ingress.value.description
#     }
#   }

#   # 다른 보안그룹 소스 기반 인바운드 규칙 동적 생성
#   dynamic "ingress" {
#     for_each = var.ingress_with_source_security_group_id
#     content {
#       from_port       = ingress.value.from_port
#       to_port         = ingress.value.to_port
#       protocol        = ingress.value.protocol
#       security_groups = [ingress.value.source_security_group_id]
#       description     = ingress.value.description
#     }
#   }

#   # 아웃바운드 규칙 동적 생성
#   dynamic "egress" {
#     for_each = var.egress_rules
#     content {
#       from_port   = egress.value.from_port
#       to_port     = egress.value.to_port
#       protocol    = egress.value.protocol
#       cidr_blocks = egress.value.cidr_blocks
#       description = egress.value.description
#     }
#   }

#   tags = merge(
#     { "Name" = var.name },
#     var.tags
#   )
# }
