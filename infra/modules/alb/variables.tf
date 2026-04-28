variable "alb_name" {
  type = string
}

variable "internal" {
  type = bool
}

variable "security_group_ids" {
  type = list(string)
}

variable "subnet_ids" {
  type = list(string)
}

variable "tags" {
  type = map(string)
}

variable "target_groups" {
  type = map(object({
    name              = string
    port              = number
    protocol          = string
    health_check_path = string
  }))
}

variable "target_type" {
  type    = string
  default = "instance"
}

variable "vpc_id" {
  type = string
}

variable "certification_arn" {
  description = "HTTPS Listener Certification"
  type        = string
  default     = null
}

variable "http_redirect" {
  description = "http -> https redirect 생성 여부"
  type        = bool
  default     = true
}

variable "listener_port" {
  type = number
}

variable "listener_protocol" {
  type = string
}

variable "rules" {
  type = map(object({
    priority         = number
    target_group_key = string
    path_pattern     = optional(list(string))
    host_header      = optional(list(string))
  }))
}
