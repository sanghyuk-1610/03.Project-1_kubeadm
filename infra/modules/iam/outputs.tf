output "instance_profile_name" {
  description = "생성한 IAM Instance 프로파일 이름"
  value       = aws_iam_instance_profile.instance_profile.name
}
