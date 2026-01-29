variable "instance_type" {
  description = "EC2 Type"
}

variable "ami_id" {
  description = "AMI ID"
}

variable "subnet_id" {
  description = "EC2 Subnet ID"
}

variable "key_name" {

}

variable "vpc_security_group_ids" {
  description = "SecurityGroup List"
  type        = list(string)
}

variable "user_data" {
  default = null
}

variable "root_block_device" {
  default = 20
}

variable "tags" {
  type    = map(string)
  default = {}
}

variable "instance_name" {
  description = "EC2 Name Tag"
}

variable "iam_instance_profile" {
  type    = string
  default = null
}
