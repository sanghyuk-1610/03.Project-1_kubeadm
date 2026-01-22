# module "ec2_iam_roles" {
#   source    = "../modules/iam"
#   role_name = "${local.service_name}-ec2-role"

#   assume_role_policy = jsonencode({
#     Version = "2012-10-17"
#     Statement = [
#       {
#         Effect = "Allow"
#         Principal = {
#           Service = ["ec2.amazonaws.com"]
#         }
#         Action = ["sts:AssumeRole"]
#       }
#     ] }
#   )


#   policy_arns = [
#   "arn:aws:iam::aws:policy/service-role/AmazonEBSCSIDriverPolicy"]

#   tags = {
#     Name = "${local.service_name}-ec2-role"
#   }
# }


