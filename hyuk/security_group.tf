resource "aws_security_group" "bastion_sg" {
  name        = "bastion-sg"
  description = "bastion security group"
  vpc_id      = module.main_vpc.vpc_id

  ingress {
    from_port = 22
    to_port   = 22
    protocol  = "tcp"
    cidr_blocks = [
      "0.0.0.0/0"
    ]
  }

  egress {
    from_port = 0
    to_port   = 0
    protocol  = "-1"
    cidr_blocks = [
      "0.0.0.0/0"
    ]
  }
}

resource "aws_security_group" "master_sg" {
  name        = "master-sg"
  description = "master-node security group"
  vpc_id      = module.main_vpc.vpc_id

  ingress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = module.main_vpc.private_cidr_blocks
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = module.main_vpc.private_cidr_blocks
  }
}

resource "aws_security_group_rule" "master_from_bastion_sg" {
  type                     = "ingress"
  from_port                = 22
  to_port                  = 22
  protocol                 = "tcp"
  security_group_id        = aws_security_group.master_sg.id
  source_security_group_id = aws_security_group.bastion_sg.id
}


resource "aws_security_group" "worker_sg" {
  name        = "worker-sg"
  description = "worker-node security group"
  vpc_id      = module.main_vpc.vpc_id

  ingress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = module.main_vpc.private_cidr_blocks
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = module.main_vpc.private_cidr_blocks
  }
}

resource "aws_security_group_rule" "worker_from_bastion_sg" {
  type                     = "ingress"
  from_port                = 22
  to_port                  = 22
  protocol                 = "tcp"
  security_group_id        = aws_security_group.worker_sg.id
  source_security_group_id = aws_security_group.bastion_sg.id
}

# # --- Master Node Security Group ---
# module "master_sg" {
#   source      = "../modules/securitygroup" # 모듈 경로
#   name        = "${local.service_name}-master-sg"
#   description = "Master node access rules"
#   vpc_id      = module.main_vpc.vpc_id

#   ingress_rules = [
#     {
#       description = "SSH from anywhere (Public Access)"
#       from_port   = 22
#       to_port     = 22
#       protocol    = "tcp"
#       cidr_blocks = ["0.0.0.0/0"]
#     },
#     {
#       description = "K8s Control Plane/Pod Comm (Private CIDR)"
#       from_port   = 0
#       to_port     = 0
#       protocol    = "-1"
#       cidr_blocks = module.main_vpc.private_cidr_blocks
#     }
#   ]
#   # egress_rules는 default(모두 허용) 사용
#   # ingress_with_source_security_group_id는 없으므로 생략
# }


# # --- Worker Node Security Group ---
# module "worker_sg" {
#   source      = "../modules/securitygroup"
#   name        = "${local.service_name}-worker-sg"
#   description = "Worker node access rules"
#   vpc_id      = module.main_vpc.vpc_id

#   # CIDR 기반 규칙
#   ingress_rules = [
#     {
#       description = "Kubelet and SSH from Private Subnet"
#       from_port   = 0
#       to_port     = 65535
#       protocol    = "tcp"
#       cidr_blocks = module.main_vpc.private_cidr_blocks
#     },
#     {
#       description = "Pod-to-Pod Communication (CNI)"
#       from_port   = 0
#       to_port     = 0
#       protocol    = "-1"
#       cidr_blocks = module.main_vpc.private_cidr_blocks
#     }
#   ]

#   # 다른 보안 그룹 소스 기반 규칙
#   ingress_with_source_security_group_id = [
#     {
#       description              = "SSH from master"
#       from_port                = 22
#       to_port                  = 22
#       protocol                 = "tcp"
#       source_security_group_id = module.master_sg.security_group_id # master 모듈의 출력을 참조
#     },
#     {
#       description              = "k8s use port from master"
#       from_port                = 10250
#       to_port                  = 10250
#       protocol                 = "tcp"
#       source_security_group_id = module.master_sg.security_group_id # master 모듈의 출력을 참조
#     },
#     {
#       description              = "Allow traffic from ALB"
#       from_port                = 30000
#       to_port                  = 32767
#       protocol                 = "tcp"
#       source_security_group_id = module.alb_sg.security_group_id # alb 모듈의 출력을 참조
#     }
#   ]
# }

# module "alb_sg" {
#   source      = "../modules/securitygroup"
#   name        = "${local.service_name}-alb-sg"
#   description = "ALB access rules"
#   vpc_id      = module.main_vpc.vpc_id

#   # 외부 인터넷에서 HTTP/HTTPS 트래픽을 허용
#   ingress_rules = [
#     {
#       description = "Allow HTTP from anywhere"
#       from_port   = 80
#       to_port     = 80
#       protocol    = "tcp"
#       cidr_blocks = ["0.0.0.0/0"]
#     },
#     {
#       description = "Allow HTTPS from anywhere"
#       from_port   = 443
#       to_port     = 443
#       protocol    = "tcp"
#       cidr_blocks = ["0.0.0.0/0"]
#     }
#   ]
# }
