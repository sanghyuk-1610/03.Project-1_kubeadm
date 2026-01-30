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
  name        = "web-tg"
  port        = var.web_app_port
  protocol    = "HTTP"
  target_type = "instance"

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

resource "aws_lb_target_group_attachment" "web_attachment" {
  for_each         = toset(local.worker_instance_ids)
  target_group_arn = aws_lb_target_group.web_tg.arn
  target_id        = each.value
  port             = var.web_app_port
}

resource "aws_lb_target_group_attachment" "api_attachment" {
  for_each         = toset(local.worker_instance_ids)
  target_group_arn = aws_lb_target_group.api_tg.arn
  target_id        = each.value
  port             = var.api_app_port
}

# resource "aws_lb" "main" {
#   name               = "${local.service_name}-alb"
#   internal           = false
#   load_balancer_type = "application"
#   security_groups    = [module.alb_sg.security_group_id]
#   subnets            = module.main_vpc.public_subnet_ids

#   tags = {
#     name = "${local.service_name}-alb"
#   }
# }

# resource "aws_lb_target_group" "main" {
#   name        = "${local.service_name}-tg"
#   port        = 30080
#   protocol    = "HTTP"
#   vpc_id      = module.main_vpc.vpc_id
#   target_type = "instance"

#   health_check {
#     enabled = true
#     # path    = "/"
#     path     = "/healthz"
#     protocol = "HTTP"
#     matcher  = "200-399"
#   }
# }

# resource "aws_lb_listener" "http" {
#   load_balancer_arn = aws_lb.main.arn
#   port              = 80
#   protocol          = "HTTP"
#   default_action {
#     type             = "forward"
#     target_group_arn = aws_lb_target_group.main.arn
#   }
# }

# resource "aws_lb_target_group_attachment" "worker_nodes" {
#   count            = length(module.worker_nodes)
#   target_group_arn = aws_lb_target_group.main.arn
#   target_id        = module.worker_nodes[count.index].instance_id
#   port             = 30080
# }
