locals {
  worker_private_ips = [for k, v in module.worker_ec2 : v.private_ip]
}

resource "local_file" "ansible_inventory" {
  content = templatefile("${path.module}/inventory.tftpl", {
    bastion_public_ip  = module.bastion_ec2.public_ip
    master_private_ip  = module.master_ec2.private_ip
    worker_private_ips = local.worker_private_ips
    mgmt_private_ip    = module.mgmt_ec2.private_ip
    key_path           = "~/.ssh/hyuk-key.pem"
  })

  filename        = "${path.module}/../k8s-ansible/inventory/hosts.ini"
  file_permission = "0644"
}
