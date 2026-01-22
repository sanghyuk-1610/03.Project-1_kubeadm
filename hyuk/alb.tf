# resource "aws_lb" "main" {
#   name               = "${local.service_name}-alb"
#   internal           = false
#   load_balancer_type = "application"
#   security_groups    = [module.alb_sg.security_group_id]
#   subnets            = module.main_vpc.public_subnet_ids

#   tags = {
#     name = "${local.service_name}-alb"
#   }
# }

# resource "aws_lb_target_group" "main" {
#   name        = "${local.service_name}-tg"
#   port        = 30080
#   protocol    = "HTTP"
#   vpc_id      = module.main_vpc.vpc_id
#   target_type = "instance"

#   health_check {
#     enabled = true
#     # path    = "/"
#     path     = "/healthz"
#     protocol = "HTTP"
#     matcher  = "200-399"
#   }
# }

# resource "aws_lb_listener" "http" {
#   load_balancer_arn = aws_lb.main.arn
#   port              = 80
#   protocol          = "HTTP"
#   default_action {
#     type             = "forward"
#     target_group_arn = aws_lb_target_group.main.arn
#   }
# }

# resource "aws_lb_target_group_attachment" "worker_nodes" {
#   count            = length(module.worker_nodes)
#   target_group_arn = aws_lb_target_group.main.arn
#   target_id        = module.worker_nodes[count.index].instance_id
#   port             = 30080
# }
