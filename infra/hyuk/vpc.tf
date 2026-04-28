module "main_vpc" {
  source       = "../modules/vpc"
  service_name = local.service_name
  vpc_cidr     = var.vpc_cidr

  # data로 조회한 az에서 name만 추출
  availability_zones = [
    for az in data.aws_availability_zone.azs : az.name
  ]
  subnet_network_bit = 8
  # public subnet 0 사용 x
  public_subnets  = [1, 2, 3]
  private_subnets = [101, 102, 103]

  enable_nat_gateway = true
  tags               = local.common_tags
}
