# 지정한 가용영역에 대한 정보를 실제로 조회
# toset으로 중복과 순서 제거 후 set(string) 변환
# 그 후 for_each가 toset의 결과물을 map 구조로 변환
data "aws_availability_zone" "azs" {
  for_each = toset(var.availability_zone)
  name     = each.value
}

data "aws_ami" "ubuntu" {
  most_recent = true
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }
  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
  owners = ["099720109477"]
}

data "aws_acm_certificate" "acm" {
  domain      = var.domain_name
  statuses    = ["ISSUED"]
  most_recent = true
}
