variable "vpc_cidr" {
  type = string
}

variable "tags" {
  default = {}
}

variable "service_name" {
  default = ""
}

variable "availability_zones" {
  type = list(string)
}

# cidr을 계산하기 위한 인덱스는 list(number)타입
variable "public_subnets" {
  type = list(number)
}

variable "private_subnets" {
  type = list(number)
}

variable "subnet_network_bit" {
  type = number
}

variable "enable_nat_gateway" {
  type    = bool
  default = false
}
