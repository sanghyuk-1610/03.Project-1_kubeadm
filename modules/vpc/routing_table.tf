resource "aws_route_table" "public_rt" {
  vpc_id = aws_vpc.vpc.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-public-rt", var.service_name)
    })
  )
}

resource "aws_route_table_association" "public_rt_assosiation" {
  for_each       = toset(var.public_subnets)
  subnet_id      = aws_subnet.public[each.value].id
  route_table_id = aws_route_table.public_rt.id
}

resource "aws_route_table" "private_rt" {
  vpc_id = aws_vpc.vpc.id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.nat.id
  }

  tags = merge(
    var.tags,
    tomap({
      "Name" = format("%s-private-rt", var.service_name)
    })
  )
}

resource "aws_route_table_association" "private_rt_assosiation" {
  for_each       = toset(var.private_subnets)
  subnet_id      = aws_subnet.private[each.value].id
  route_table_id = aws_route_table.private_rt.id
}
