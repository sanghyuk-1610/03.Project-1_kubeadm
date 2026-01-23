resource "aws_subnet" "public" {
  for_each = toset(var.public_subnets)
  # count  = length(var.public_subnets)
  vpc_id = aws_vpc.vpc.id

  # 변수에서 az를 list(string)으로 받고 있으니, 별도 지정 없이 [count.index]로
  availability_zone = var.availability_zones[count.index]

  # CIDR 계산: cidrsubnet(10.0.0.0/16, 8, 0) -> 10.0.0.0/24
  #          cidrsubnet(10.0.0.0/16, 8, 1) -> 10.0.1.0/24
  cidr_block = cidrsubnet(var.vpc_cidr, var.subnet_network_bit, var.public_subnets[count.index])

  map_public_ip_on_launch = true

  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-public-%s", var.service_name, var.availability_zones[count.index])
    })
  )
}

resource "aws_subnet" "privates" {
  for_each = toset(var.private_subnets)
  # count  = length(var.private_subnets)
  vpc_id = aws_vpc.vpc.id

  availability_zone = var.availability_zones[count.index]

  cidr_block = cidrsubnet(var.vpc_cidr, var.subnet_network_bit, var.private_subnets[count.index])

  map_public_ip_on_launch = false

  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-private-%s", var.service_name, var.availability_zones[count.index])
    })
  )
}
