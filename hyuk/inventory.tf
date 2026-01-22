# resource "local_file" "ansible_inventory" {
#   content = templatefile("${path.module}/inventory.tftpl", {
#     master_public_ip   = module.master_node.public_ip[0]
#     worker_private_ips = flatten(module.worker_nodes[*].private_ips)
#     key_path           = "../../../hyuk-key.pem"
#   })

#   # 경로 지정
#   filename = "${path.module}/../k8s-ansible/inventory/hosts.ini"
# }
