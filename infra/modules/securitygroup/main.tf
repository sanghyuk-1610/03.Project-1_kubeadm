resource "aws_security_group" "securitygroup" {
  name        = var.name
  description = var.description
  vpc_id      = var.vpc_id

  revoke_rules_on_delete = true

  # dynamic "ingress" {
  #   for_each = var.ingress_cidr_rules
  #   content {
  #     from_port   = ingress.value.from_port
  #     to_port     = ingress.value.to_port
  #     protocol    = ingress.value.protocol
  #     cidr_blocks = [ingress.value.cidr]
  #   }
  # }

  # dynamic "egress" {
  #   for_each = var.egress_cidr_rules
  #   content {
  #     from_port   = egress.value.from_port
  #     to_port     = egress.value.to_port
  #     protocol    = egress.value.protocol
  #     cidr_blocks = [egress.value.cidr]
  #   }
  # }
}

resource "aws_security_group_rule" "ingress_cidr" {
  for_each = {
    for idx, rule in var.ingress_cidr_rules : idx => rule
  }

  type              = "ingress"
  from_port         = each.value.from_port
  to_port           = each.value.to_port
  protocol          = each.value.protocol
  cidr_blocks       = [each.value.cidr]
  security_group_id = aws_security_group.securitygroup.id
}

resource "aws_security_group_rule" "egress_cidr" {
  for_each = {
    for idx, rule in var.egress_cidr_rules : idx => rule
  }

  type              = "egress"
  from_port         = each.value.from_port
  to_port           = each.value.to_port
  protocol          = each.value.protocol
  cidr_blocks       = [each.value.cidr]
  security_group_id = aws_security_group.securitygroup.id
}
