output "vpc_id" {
  value = aws_vpc.vpc.id
}

# subnet은 local block에서 for_each로 생성되기 때문에 values를 거쳐서 output
output "public_subnet_ids" {
  value = values(aws_subnet.public)[*].id
}

output "private_subnet_ids" {
  value = values(aws_subnet.private)[*].id
}

output "private_cidr_blocks" {
  description = "모든 Private Subnet의 CIDR 블록 목록 (SG 참조용)"
  value       = values(aws_subnet.private)[*].cidr_block
}

# output "private_route_table_ids" {
#   description = "모든 Private Route Table ID 목록"
#   value       = aws_route_table.privates[*].id
# }

# output "id" {
#   value = try(aws_nat_gateway.nat[0].id, null)
# }
