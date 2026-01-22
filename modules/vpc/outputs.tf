# output "vpc_id" {
#   value = aws_vpc.vpc.id
# }

# output "public_subnet_ids" {
#   value = aws_subnet.public[*].id
# }

# output "private_subnet_ids" {
#   value = aws_subnet.privates[*].id
# }

# output "private_cidr_blocks" {
#   description = "모든 Private Subnet의 CIDR 블록 목록 (SG 참조용)"
#   value       = aws_subnet.privates[*].cidr_block
# }

# output "private_route_table_ids" {
#   description = "모든 Private Route Table ID 목록"
#   value       = aws_route_table.privates[*].id
# }

# output "id" {
#   value = try(aws_nat_gateway.nat[0].id, null)
# }
