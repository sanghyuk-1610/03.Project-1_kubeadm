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

