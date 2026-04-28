module "worker_iam" {
  source = "../modules/iam"

  role_name = "${local.service_name}-worker"
  policy_arns = [
    "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryFullAccess",
    "arn:aws:iam::aws:policy/AmazonEC2FullAccess"
  ]
}

module "mgmt_iam" {
  source = "../modules/iam"

  role_name = "${local.service_name}-mgmt"
  policy_arns = [
    "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryFullAccess",
    "arn:aws:iam::aws:policy/AmazonEC2FullAccess"
  ]
}
