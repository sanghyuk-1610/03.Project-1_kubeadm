resource "aws_instance" "bastion" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = "t3.micro"
  subnet_id     = module.main_vpc.public_subnet_ids[0]
  key_name      = var.key_name

  vpc_security_group_ids = [aws_security_group.bastion_sg.id]


  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }
  tags = merge(
    local.common_tags,
    {
      Name = "bastion"
    }
  )
}

resource "aws_instance" "master" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = "t3.medium"
  subnet_id     = module.main_vpc.private_subnet_ids[0]
  key_name      = var.key_name

  vpc_security_group_ids = [aws_security_group.master_sg.id]


  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }
  tags = merge(
    local.common_tags,
    {
      Name = "master-node"
    }
  )
}

resource "aws_instance" "worker" {
  for_each = {
    for idx, subnet_id in module.main_vpc.private_subnet_ids :
    idx => subnet_id
  }

  ami           = data.aws_ami.ubuntu.id
  instance_type = "t3.large"
  subnet_id     = each.value
  key_name      = var.key_name

  vpc_security_group_ids = [aws_security_group.worker_sg.id]


  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }
  tags = {
    Name = format("%s-worker-%s", local.service_name, each.key)
  }
}

# module "master_node" {
#   source        = "../modules/ec2"
#   instance_name = "${local.service_name}-master"
#   instance_type = var.master_instance_type
#   ami_id        = data.aws_ami.ubuntu.id

#   subnet_id = module.main_vpc.public_subnet_ids[0]

#   key_name       = var.key_name
#   instance_count = 1

#   vpc_security_group_ids = [module.master_sg.security_group_id]

#   root_block_device = var.ebs_size
# }


# module "worker_nodes" {
#   source         = "../modules/ec2"
#   count          = var.worker_count
#   instance_name  = "${local.service_name}-worker"
#   instance_index = count.index
#   instance_type  = var.worker_instance_type
#   ami_id         = data.aws_ami.ubuntu.id

#   subnet_id              = module.main_vpc.private_subnet_ids[count.index % length(module.main_vpc.private_subnet_ids)]
#   key_name               = var.key_name
#   instance_count         = 1
#   root_block_device      = var.ebs_size
#   vpc_security_group_ids = [module.worker_sg.security_group_id]
#   iam_instance_profile   = module.ec2_iam_roles.instance_profile_name
# }

