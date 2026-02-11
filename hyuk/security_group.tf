module "bastion_sg" {
  source      = "../modules/securitygroup"
  name        = "bastion-sg"
  description = "bastion-ec2 sg"
  vpc_id      = module.main_vpc.vpc_id

  ingress_cidr_rules = [
    {
      from_port = 22
      to_port   = 22
      protocol  = "tcp"
      cidr      = "0.0.0.0/0"
    }
  ]


  egress_cidr_rules = [
    {
      from_port = 0
      to_port   = 0
      protocol  = "-1"
      cidr      = "0.0.0.0/0"
    }
  ]
}

module "master_sg" {
  source      = "../modules/securitygroup"
  name        = "master-sg"
  description = "master-node-ec2 sg"
  vpc_id      = module.main_vpc.vpc_id

  egress_cidr_rules = [
    {
      from_port = 0
      to_port   = 0
      protocol  = "-1"
      cidr      = "0.0.0.0/0"
    }
  ]
}

module "worker_sg" {
  source      = "../modules/securitygroup"
  name        = "worker-sg"
  description = "worker-node-ec2 sg"
  vpc_id      = module.main_vpc.vpc_id

  ingress_cidr_rules = [
    for cidr in module.main_vpc.private_cidr_blocks :
    {
      from_port = 30000
      to_port   = 32767
      protocol  = "tcp"
      cidr      = cidr
    }
  ]

  egress_cidr_rules = [
    {
      from_port = 0
      to_port   = 0
      protocol  = "-1"
      cidr      = "0.0.0.0/0"
    }
  ]
}

module "mgmt_sg" {
  source      = "../modules/securitygroup"
  name        = "mgmt-ag"
  description = "mgmt-node-ec2 sg"
  vpc_id      = module.main_vpc.vpc_id

  egress_cidr_rules = [
    {
      from_port = 0
      to_port   = 0
      protocol  = "-1"
      cidr      = "0.0.0.0/0"
    }
  ]
}



module "alb_sg" {
  source      = "../modules/securitygroup"
  name        = "alb-sg"
  description = "alb sg"
  vpc_id      = module.main_vpc.vpc_id

  ingress_cidr_rules = [
    {
      from_port = 80
      to_port   = 80
      protocol  = "tcp"
      cidr      = "0.0.0.0/0"
    },
    {
      from_port = 443
      to_port   = 443
      protocol  = "tcp"
      cidr      = "0.0.0.0/0"
    }
  ]

  egress_cidr_rules = [
    {
      from_port = 0
      to_port   = 0
      protocol  = "-1"
      cidr      = "0.0.0.0/0"
    }
  ]
}

# 다른 SG를 Source로 하는 SG Rule 생성
resource "aws_security_group_rule" "master_from_bastion_sg" {
  type                     = "ingress"
  from_port                = 22
  to_port                  = 22
  protocol                 = "tcp"
  security_group_id        = module.master_sg.id
  source_security_group_id = module.bastion_sg.id
}

resource "aws_security_group_rule" "master_from_worker_sg" {
  for_each = {
    apiserver = 6443
    kubelet   = 10250
  }

  type                     = "ingress"
  from_port                = each.value
  to_port                  = each.value
  protocol                 = "tcp"
  security_group_id        = module.master_sg.id
  source_security_group_id = module.worker_sg.id
}


resource "aws_security_group_rule" "worker_from_bastion_sg" {
  type                     = "ingress"
  from_port                = 22
  to_port                  = 22
  protocol                 = "tcp"
  security_group_id        = module.worker_sg.id
  source_security_group_id = module.bastion_sg.id
}

resource "aws_security_group_rule" "worker_from_master_sg" {
  type                     = "ingress"
  from_port                = 10250
  to_port                  = 10250
  protocol                 = "tcp"
  security_group_id        = module.worker_sg.id
  source_security_group_id = module.master_sg.id
}

resource "aws_security_group_rule" "worker_to_worker_sg" {
  type                     = "ingress"
  from_port                = 0
  to_port                  = 0
  protocol                 = "-1"
  security_group_id        = module.worker_sg.id
  source_security_group_id = module.worker_sg.id
}

resource "aws_security_group_rule" "worker_from_alb_sg" {
  type                     = "ingress"
  from_port                = 30000
  to_port                  = 32767
  protocol                 = "-1"
  security_group_id        = module.worker_sg.id
  source_security_group_id = module.alb_sg.id
}

resource "aws_security_group_rule" "mgmt_from_bastion_sg" {
  type                     = "ingress"
  from_port                = 22
  to_port                  = 22
  protocol                 = "tcp"
  security_group_id        = module.mgmt_sg.id
  source_security_group_id = module.bastion_sg.id
}

resource "aws_security_group_rule" "mgmt_from_alb_sg" {
  for_each = {
    jenkins = 30001
    argocd  = 30002
  }

  type                     = "ingress"
  from_port                = each.value
  to_port                  = each.value
  protocol                 = "tcp"
  security_group_id        = module.mgmt_sg.id
  source_security_group_id = module.alb_sg.id
}

resource "aws_security_group_rule" "mgmt_from_master_sg" {
  type                     = "ingress"
  from_port                = 0
  to_port                  = 0
  protocol                 = "-1"
  security_group_id        = module.mgmt_sg.id
  source_security_group_id = module.master_sg.id
}

resource "aws_security_group_rule" "mgmt_from_worker_sg" {
  type                     = "ingress"
  from_port                = 0
  to_port                  = 0
  protocol                 = "-1"
  security_group_id        = module.mgmt_sg.id
  source_security_group_id = module.worker_sg.id
}



