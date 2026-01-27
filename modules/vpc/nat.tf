resource "aws_eip" "nat_eip" {
  for_each = var.enable_nat_gateway ? local.public_subnets : {}
  domain   = "vpc"
  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-nat-eip-%s", var.service_name, each.key)
    })
  )
}

resource "aws_nat_gateway" "nat" {
  for_each = var.enable_nat_gateway ? local.public_subnets : {}

  allocation_id = aws_eip.nat_eip[each.key].id
  subnet_id     = aws_subnet.public[each.key].id


  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-nat-gateway-%s", var.service_name, each.key)
    })
  )
  depends_on = [aws_eip.nat_eip]
}



