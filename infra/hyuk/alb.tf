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
      health_check_path = "/healthz"
    }

    api_tg = {
      name              = "api-tg"
      port              = var.api_app_port
      protocol          = "HTTP"
      health_check_path = "/healthz"
    }

    jenkins_tg = {
      name              = "jenkins-tg"
      port              = var.jenkins_port
      protocol          = "HTTP"
      health_check_path = "/login"
    }

    argocd_tg = {
      name              = "argocd-tg"
      port              = var.argocd_port
      protocol          = "HTTP"
      health_check_path = "/"
    }
    grafana_tg = {
      name              = "grafana-tg"
      port              = var.grafana_port
      protocol          = "HTTP"
      health_check_path = "/api/health"
    }

    kibana_tg = {
      name              = "kibana-tg"
      port              = var.kibana_port
      protocol          = "HTTP"
      health_check_path = "/api/status"
    }
  }

  #listener rule 생성
  rules = {
    web_rule = {
      priority         = 60
      target_group_key = "web_tg"
      path_pattern = [
        "/*"
      ]
    }
    api_rule = {
      priority         = 50
      target_group_key = "api_tg"
      path_pattern = [
        "/api/*"
      ]
    }

    jenkins_rule = {
      priority         = 10
      target_group_key = "jenkins_tg"
      host_header      = ["jenkins.hyuk-1610.com"]
    }

    argocd_rule = {
      priority         = 20
      target_group_key = "argocd_tg"
      host_header      = ["argocd.hyuk-1610.com"]
    }

    grafana_rule = {
      priority         = 30
      target_group_key = "grafana_tg"
      host_header      = ["grafana.hyuk-1610.com"]
    }

    kibana_rule = {
      priority         = 40
      target_group_key = "kibana_tg"
      host_header      = ["kibana.hyuk-1610.com"]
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

# jenkins, argocd가 실행될 mgmt node는 ec2 1대이므로, for each를 사용하지 않음
# ec2 module에서 output을 map으로 하기 때문에 map의 values를 꺼내서 사용
resource "aws_lb_target_group_attachment" "jenkins_attach" {
  target_group_arn = module.worker_alb.target_group_arns["jenkins_tg"]
  target_id        = values(module.mgmt_ec2.instance_ids_map)[0]
  port             = var.jenkins_port
}

resource "aws_lb_target_group_attachment" "argocd_attach" {
  target_group_arn = module.worker_alb.target_group_arns["argocd_tg"]
  target_id        = values(module.mgmt_ec2.instance_ids_map)[0]
  port             = var.argocd_port
}

resource "aws_lb_target_group_attachment" "grafana_attach" {
  target_group_arn = module.worker_alb.target_group_arns["grafana_tg"]
  target_id        = values(module.mgmt_ec2.instance_ids_map)[0]
  port             = var.grafana_port
}

resource "aws_lb_target_group_attachment" "kibana_attach" {
  target_group_arn = module.worker_alb.target_group_arns["kibana_tg"]
  target_id        = values(module.mgmt_ec2.instance_ids_map)[0]
  port             = var.kibana_port
}




