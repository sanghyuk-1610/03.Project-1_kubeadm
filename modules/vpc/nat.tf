# resource "aws_eip" "nat_eip" {
#   count  = var.enable_nat_gateway ? length(var.public_subnets) : 0
#   domain = "vpc"
#   tags = merge(
#     var.tags,
#     tomap({
#       "Name" = format("%s-nat-%s-eip", var.service_name, element(var.availability_zones, count.index).name_suffix)
#     })
#   )
# }

# resource "aws_nat_gateway" "nat" {
#   count = var.enable_nat_gateway ? length(var.public_subnets) : 0

#   allocation_id = aws_eip.nat_eip[count.index].id
#   subnet_id     = aws_subnet.public[count.index].id


#   tags = merge(
#     var.tags,
#     tomap({
#       "Name" = format("%s-nat-gateway-%s", var.service_name, element(var.availability_zones, count.index).name_suffix)
#     })
#   )
#   depends_on = [aws_eip.nat_eip]
# }



