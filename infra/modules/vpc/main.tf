resource "aws_vpc" "vpc" {
  cidr_block            = var.vpc_cidr
  enable_dns_hostnames  = true
  enable_dns_support    = true
  instance_tenancy      = "default"
  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-vpc", var.service_name)
    })
  )
}