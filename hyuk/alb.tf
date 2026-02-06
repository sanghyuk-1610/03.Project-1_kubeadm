module "worker_alb" {
  source = "../modules/alb"
  # alb 생성
  alb_name           = "worker-alb"
  internal           = false
  security_group_ids = [module.alb_sg.id]
  vpc_id             = module.main_vpc.vpc_id
  subnet_ids         = module.main_vpc.public_subnet_ids
  tags               = local.common_tags

  # listener 생성
  listener_port     = 443
  listener_protocol = "HTTPS"
  certification_arn = data.aws_acm_certificate.acm.arn
  http_redirect     = true

  # target group 생성
  target_groups = {
    web_tg = {
      name              = "web-tg"
      port              = var.web_app_port
      protocol          = "HTTP"
      health_check_path = "/"
    }
    api_tg = {
      name              = "api-tg"
      port              = var.api_app_port
      protocol          = "HTTP"
      health_check_path = "/healthz"
    }
  }

  #listener rule 생성
  rules = {
    web_rule = {
      priority         = 10
      target_group_key = "web_tg"
      path_pattern = [
        "/*"
      ]
    }
    api_rule = {
      priority         = 20
      target_group_key = "api_tg"
      path_pattern = [
        "/api/*"
      ]
    }
  }
}

# target group alb attach
# for_each는 map 또는 set of strings 타입의 값만 인자로 받을 수 있음
# module에서 output을 출력한걸 -> local에서 하나로 merge -> 해당 값 사용
resource "aws_lb_target_group_attachment" "worker_web_attach" {
  for_each         = local.worker_instance_ids
  target_group_arn = module.worker_alb.target_group_arns["web_tg"]
  target_id        = each.value
  port             = var.web_app_port
}

resource "aws_lb_target_group_attachment" "worker_api_attach" {
  for_each         = local.worker_instance_ids
  target_group_arn = module.worker_alb.target_group_arns["api_tg"]
  target_id        = each.value
  port             = var.api_app_port
}

# resource "aws_lb" "worker_alb" {
#   name               = "worker-alb"
#   load_balancer_type = "application"
#   security_groups    = [module.alb_sg.id]
#   subnets            = module.main_vpc.public_subnet_ids

#   tags = {
#     name = "worker-alb"
#   }
# }

# resource "aws_lb_target_group" "web_tg" {
#   name = "web-tg"
#   port = var.web_app_port

#   protocol    = "HTTP"
#   target_type = "instance"
#   vpc_id      = module.main_vpc.vpc_id

#   # health_check 경로 추후 변경 필요

#   health_check {
#     path = "/"
#     port = "traffic-port"
#   }
# }

# resource "aws_lb_target_group" "api_tg" {
#   name = "api-tg"
#   port = var.api_app_port

#   protocol    = "HTTP"
#   target_type = "instance"
#   vpc_id      = module.main_vpc.vpc_id

#   # health_check 경로 추후 변경 필요
#   health_check {
#     path = "/healthz"
#     port = "traffic-port"
#   }
# }

# resource "aws_lb_listener" "worker_listener" {
#   load_balancer_arn = aws_lb.worker_alb.arn
#   port              = 80
#   protocol          = "HTTP"
#   default_action {
#     type = "fixed-response"
#     fixed_response {
#       content_type = "text/plain"
#       status_code  = "404"
#       message_body = "Not Found"
#     }
#   }
# }

# resource "aws_lb_listener_rule" "web_rule" {
#   listener_arn = aws_lb_listener.worker_listener.arn
#   priority     = 10

#   action {
#     type             = "forward"
#     target_group_arn = aws_lb_target_group.web_tg.arn
#   }

#   condition {
#     path_pattern {
#       values = [
#         "/*"
#       ]
#     }
#   }
# }

# resource "aws_lb_listener_rule" "api_rule" {
#   listener_arn = aws_lb_listener.worker_listener.arn
#   priority     = 20

#   action {
#     type             = "forward"
#     target_group_arn = aws_lb_target_group.api_tg.arn
#   }

#   condition {
#     path_pattern {
#       values = [
#         "/api/*"
#       ]
#     }
#   }
# }




