# Environment profile, revision 1c: revision 1b with the google provider 7, so that the cluster can allow Kubernetes
# ServiceAccount tokens on its DNS-based endpoint as the first plan requires for Phase 1 (Phase 0 unit 5, "Environments").
# Declares nothing that bears a secret (credential and disclosure rule 2).

terraform {
  required_version = ">= 1.8.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
  backend "gcs" {
    bucket = "sidefx-bucket"
    prefix = "environments/development"
  }
}

variable "project" {
  type    = string
  default = "sidefx-514513"
}

variable "region" {
  type    = string
  default = "us-east4"
}

provider "google" {
  project = var.project
  region  = var.region
}

# The services the network and the cluster need. Bootstrap step 1 enabled them so the infrastructure account
# could act; declaring them keeps them under the plan, and they are never disabled by a destroy.
resource "google_project_service" "required" {
  for_each           = toset(["compute.googleapis.com", "container.googleapis.com"])
  project            = var.project
  service            = each.value
  disable_on_destroy = false
}

resource "google_compute_network" "development" {
  name                    = "sfx-development"
  project                 = var.project
  auto_create_subnetworks = false
  routing_mode            = "REGIONAL"
  depends_on              = [google_project_service.required]
}

resource "google_compute_subnetwork" "development" {
  name                     = "sfx-development-${var.region}"
  project                  = var.project
  region                   = var.region
  network                  = google_compute_network.development.id
  ip_cidr_range            = "10.10.0.0/20"
  private_ip_google_access = true

  secondary_ip_range {
    range_name    = "pods"
    ip_cidr_range = "10.20.0.0/16"
  }

  secondary_ip_range {
    range_name    = "services"
    ip_cidr_range = "10.30.0.0/20"
  }
}

output "network" {
  value = google_compute_network.development.id
}

output "subnetwork" {
  value = google_compute_subnetwork.development.id
}
