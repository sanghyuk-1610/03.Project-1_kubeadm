# for_each에서 사용하기 수월하게 map으로 출력
output "instance_ids_map" {
  description = "인스턴스 ID map"
  value = {
    (var.instance_name) = aws_instance.instance.id
  }
}

output "private_ip" {
  description = "EC2 인스턴스의 Private IP"
  value       = aws_instance.instance.private_ip
}

output "public_ip" {
  description = "EC2 인스턴스의 Public IP (없으면 빈 문자열)"
  value       = aws_instance.instance.public_ip
}

