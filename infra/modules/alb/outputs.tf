output "target_group_arns" {
  value = {
    for k, tg in aws_lb_target_group.alb_tg : k => tg.arn
  }
}
