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

# variable "vpc_cidr" {

# }

# variable "tags" {
#   default = {}
# }

# variable "public_subnets" {

# }

# variable "availability_zones" {

# }

# variable "private_subnets" {

# }

# variable "subnet_network_bit" {

# }

# variable "enable_nat_gateway" {
#   type    = bool
#   default = false
# }
