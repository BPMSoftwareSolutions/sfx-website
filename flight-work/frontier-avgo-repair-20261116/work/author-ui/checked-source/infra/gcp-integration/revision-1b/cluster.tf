# The development cluster (first plan, "Environments"): GKE Autopilot in us-east4, with the DNS-based control
# plane endpoint enabled and the IP-based endpoints disabled. The DNS-based endpoint presents a certificate from
# a public Google authority and is reachable from another cloud with no bastion or network path, which is what
# an exchange from the runtime kernel needs. Kubernetes ServiceAccount tokens are allowed on that endpoint for
# Phase 1 and turned off in Phase 2 (a later revision). Nodes are private and reach Google APIs through Private
# Google Access; nothing is exposed to the internet.

resource "google_container_cluster" "development" {
  name             = "sfx-development"
  project          = var.project
  location         = var.region
  enable_autopilot = true

  network    = google_compute_network.development.id
  subnetwork = google_compute_subnetwork.development.id

  ip_allocation_policy {
    cluster_secondary_range_name  = "pods"
    services_secondary_range_name = "services"
  }

  private_cluster_config {
    enable_private_nodes = true
    # With the IP-based endpoints off, GKE reports the private endpoint as on; stated here so a plan of the running
    # cluster converges to no changes (verification run eb54ddbf showed true -> null otherwise).
    enable_private_endpoint = true
  }

  # Kubernetes ServiceAccount tokens on the DNS-based endpoint (Phase 1's assessor) are left off in this revision: the
  # google provider 6.50.0 the estate installs has no enable_k8s_tokens_via_dns argument (plan run 51f891fb). Until a
  # later revision turns them on, the endpoint accepts Google IAM credentials only.
  control_plane_endpoints_config {
    dns_endpoint_config {
      allow_external_traffic = true
    }
    ip_endpoints_config {
      enabled = false
    }
  }

  release_channel {
    channel = "REGULAR"
  }

  # An experiment's resources are removed through the same plan and apply route when it ends (first plan, "Cost").
  deletion_protection = false
}

output "cluster" {
  value = google_container_cluster.development.id
}

output "cluster_dns_endpoint" {
  value = google_container_cluster.development.control_plane_endpoints_config[0].dns_endpoint_config[0].endpoint
}
