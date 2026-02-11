resource "aws_lb" "alb" {
  name               = var.alb_name
  load_balancer_type = "application"
  internal           = var.internal
  security_groups    = var.security_group_ids
  subnets            = var.subnet_ids

  tags = merge(
    var.tags,
    {
      Name = var.alb_name
    }
  )
}

resource "aws_lb_target_group" "alb_tg" {
  for_each = var.target_groups
  name     = each.value.name
  port     = each.value.port
  protocol = each.value.protocol

  target_type = var.target_type
  vpc_id      = var.vpc_id

  health_check {
    path = each.value.health_check_path
    port = "traffic-port"
  }
}


resource "aws_lb_listener" "alb_listener" {
  load_balancer_arn = aws_lb.alb.arn
  port              = var.listener_port
  protocol          = var.listener_protocol
  certificate_arn   = var.certification_arn

  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      status_code  = "404"
      message_body = "Not Found"
    }
  }
}

resource "aws_lb_listener" "http_redirect" {
  # http_redirect가 true(1) 면 생성, false(0)이면 생성하지 않음(default : true)
  count = var.http_redirect ? 1 : 0

  load_balancer_arn = aws_lb.alb.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

# 경로기반과 host header 기반 rule을 모두 받을 수 있도록 설정
# try(a, b) = a가 에러시 b 반환
resource "aws_lb_listener_rule" "alb_listener_rule" {
  for_each = var.rules

  listener_arn = aws_lb_listener.alb_listener.arn
  priority     = each.value.priority

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.alb_tg[each.value.target_group_key].arn
  }

  # host header 기반
  dynamic "condition" {
    for_each = each.value.host_header != null ? each.value.host_header : []
    content {
      host_header {
        values = [condition.value]
      }
    }
  }

  # 경로 기반
  dynamic "condition" {
    for_each = each.value.path_pattern != null ? each.value.path_pattern : []
    content {
      path_pattern {
        values = [condition.value]
      }
    }
  }
}

