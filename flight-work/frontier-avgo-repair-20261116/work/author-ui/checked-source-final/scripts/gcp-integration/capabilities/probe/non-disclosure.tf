# Non-disclosure probe for plan-gcp-infrastructure (qualification Q2): no backend, one read-only data source, nothing
# is created. It runs with a sentinel stored under a throwaway vault reference, not with a credential, so the google
# provider fails to configure and its error passes through the redaction the plan program applies.

terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

provider "google" {
  project = "sidefx-514513"
  region  = "us-east4"
}

data "google_project" "this" {}
