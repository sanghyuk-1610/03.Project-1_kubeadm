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



# resource "aws_route_table_association" "public" {
#   count = length(aws_subnet.public)

#   subnet_id      = aws_subnet.public[count.index].id
#   route_table_id = aws_route_table.public.id
# }

# resource "aws_route_table" "privates" {
#   count  = length(aws_subnet.privates)
#   vpc_id = aws_vpc.vpc.id

#   tags = merge(
#     var.tags,
#     tomap({
#       "Name" = format("%s-privata-rt", var.service_name)
#     })
#   )
# }

# resource "aws_route" "private_nat_gateway_route" {
#   count = var.enable_nat_gateway ? length(var.private_subnets) : 0

#   route_table_id         = aws_route_table.privates[count.index].id
#   destination_cidr_block = "0.0.0.0/0"

#   nat_gateway_id = aws_nat_gateway.nat[count.index].id
# }


# resource "aws_route_table_association" "private" {
#   count          = length(aws_subnet.privates)
#   subnet_id      = aws_subnet.privates[count.index].id
#   route_table_id = aws_route_table.privates[count.index].id
# }


