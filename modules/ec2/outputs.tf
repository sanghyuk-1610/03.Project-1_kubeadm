# for_each에서 사용하기 수월하게 map으로 출력
output "instance_ids_map" {
  description = "인스턴스 ID map"
  value = {
    (var.instance_name) = aws_instance.instance.id
  }
}

# output "instance_ids" {
#   description = "EC2 ID 리스트"
#   value       = aws_instance.instance[*].id
# }

# output "private_ips" {
#   description = "생성된 EC2 인스턴스의 Private IP 리스트"
#   value       = aws_instance.instance[*].private_ip
# }
# output "public_ip" {
#   value = aws_instance.instance[*].public_ip
# }

