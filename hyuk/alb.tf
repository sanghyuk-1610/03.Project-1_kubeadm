resource "aws_lb" "worker_alb" {
  name               = "worker-alb"
  load_balancer_type = "application"
  security_groups    = [module.alb_sg.id]
  subnets            = module.main_vpc.public_subnet_ids

  tags = {
    name = "worker-alb"
  }
}

resource "aws_lb_target_group" "web_tg" {
  name = "web-tg"
  port = var.web_app_port

  protocol    = "HTTP"
  target_type = "instance"
  vpc_id      = module.main_vpc.vpc_id

  # health_check 경로 추후 변경 필요

  health_check {
    path = "/"
    port = "traffic-port"
  }
}

resource "aws_lb_target_group" "api_tg" {
  name = "api-tg"
  port = var.api_app_port

  protocol    = "HTTP"
  target_type = "instance"
  vpc_id      = module.main_vpc.vpc_id

  # health_check 경로 추후 변경 필요
  health_check {
    path = "/healthz"
    port = "traffic-port"
  }
}

resource "aws_lb_listener" "worker_listener" {
  load_balancer_arn = aws_lb.worker_alb.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      status_code  = "404"
      message_body = "Not Found"
    }
  }
}

resource "aws_lb_listener_rule" "web_rule" {
  listener_arn = aws_lb_listener.worker_listener.arn
  priority     = 10

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web_tg.arn
  }

  condition {
    path_pattern {
      values = [
        "/*"
      ]
    }
  }
}

resource "aws_lb_listener_rule" "api_rule" {
  listener_arn = aws_lb_listener.worker_listener.arn
  priority     = 20

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api_tg.arn
  }

  condition {
    path_pattern {
      values = [
        "/api/*"
      ]
    }
  }
}

# for_each는 map 또는 set of strings 타입의 값만 인자로 받을 수 있음
# local.worker_instance_ids는 tuple(리스트) 타입이므로, 이 값을 직접 사용하면 오류가 발생
# toset()을 사용하여 tuple을 for_each가 요구하는 set of strings 타입으로 변환
resource "aws_lb_target_group_attachment" "web_attachment" {
  for_each         = local.worker_instance_ids
  target_group_arn = aws_lb_target_group.web_tg.arn
  target_id        = each.value
  port             = var.web_app_port
}

resource "aws_lb_target_group_attachment" "api_attachment" {
  for_each         = local.worker_instance_ids
  target_group_arn = aws_lb_target_group.api_tg.arn
  target_id        = each.value
  port             = var.api_app_port
}


