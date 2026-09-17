module "bastion_ec2" {
  source = "../modules/ec2"

  instance_name = "bastion"
  ami_id        = data.aws_ami.ubuntu.id
  instance_type = "t3.micro"
  subnet_id     = module.main_vpc.public_subnet_ids[0]
  key_name      = var.key_name

  vpc_security_group_ids = [module.bastion_sg.id]

  tags = local.common_tags
}

module "master_ec2" {
  source = "../modules/ec2"

  instance_name = "master-node"
  ami_id        = data.aws_ami.ubuntu.id
  instance_type = "t3.large"
  subnet_id     = module.main_vpc.private_subnet_ids[0]
  key_name      = var.key_name

  vpc_security_group_ids = [module.master_sg.id]

  tags = local.common_tags
}

module "worker_ec2" {
  source = "../modules/ec2"

  for_each = {
    for idx, subnet_id in module.main_vpc.private_subnet_ids :
    idx => subnet_id
  }

  instance_name = format("worker-%s", each.key + 1)
  ami_id        = data.aws_ami.ubuntu.id
  instance_type = "t3.large"
  subnet_id     = each.value
  key_name      = var.key_name

  vpc_security_group_ids = [module.worker_sg.id]
  iam_instance_profile   = module.worker_iam.instance_profile_name


  tags = local.common_tags
}

module "mgmt_ec2" {
  source        = "../modules/ec2"
  instance_name = "mgmt-node"
  ami_id        = data.aws_ami.ubuntu.id
  instance_type = "t3.xlarge"
  subnet_id     = module.main_vpc.private_subnet_ids[0]
  key_name      = var.key_name

  vpc_security_group_ids = [module.mgmt_sg.id]
  iam_instance_profile   = module.mgmt_iam.instance_profile_name

  tags = local.common_tags
}

