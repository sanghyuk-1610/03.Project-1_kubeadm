resource "aws_instance" "instance" {
  ami                    = var.ami_id
  instance_type          = var.instance_type
  key_name               = var.key_name
  subnet_id              = var.subnet_id
  vpc_security_group_ids = var.vpc_security_group_ids

  user_data            = var.user_data
  iam_instance_profile = var.iam_instance_profile

  root_block_device {
    volume_size = var.root_block_device
    volume_type = "gp3"
  }

  tags = merge(
    var.tags,
    {
      Name = var.instance_name
    }
  )
}


# resource "aws_instance" "instance" {
#   count         = var.instance_count
#   ami           = var.ami_id
#   instance_type = var.instance_type
#   key_name      = var.key_name
#   subnet_id     = var.subnet_id
#   #   vpc_security_group_ids = var.security_group_ids
#   user_data = var.user_data

#   vpc_security_group_ids = var.vpc_security_group_ids
#   iam_instance_profile   = var.iam_instance_profile

#   root_block_device {
#     volume_size = var.root_block_device
#     volume_type = "gp3"
#   }

#   tags = {
#     Name = format("%s-%02d", var.instance_name, var.instance_index + 1)
#   }
# }
