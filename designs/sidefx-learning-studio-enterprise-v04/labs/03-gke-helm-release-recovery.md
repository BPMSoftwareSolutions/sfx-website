# Lab 03 — All the Pods are Ready, but customers can't finish

**Course:** Google Cloud Platform Engineering · **Level:** Senior / Principal  
**Mechanisms:** GKE, Kubernetes Service and readiness, Helm, rollout, dependency isolation, rollback  
**Competencies:** PE-01, PE-02, PE-04, PE-05, PE-06  
**Artifact status:** Teaching design and illustrative YAML; no GKE cluster deployed and no acceptance results claimed.

## The story

The settlement-status API has just been deployed. Kubernetes reports all Pods as Ready. Customers can call `/healthz` and get a 200 response, but settlement lookups keep failing because a required downstream store is unreachable.

The team says, “Kubernetes is green. Maybe the customer reports are wrong.”

What would you inspect before restarting anything?

## Explore — follow one request

Start at the API hostname. Trace DNS, the API gateway, Service, EndpointSlice, Pod and application dependency. Ask what each layer can establish. A Ready condition is meaningful, but it is not a universal promise that the customer's business obligation has been fulfilled.

An illustrative Kubernetes Deployment fragment:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: settlement-reader
spec:
  replicas: 2
  selector:
    matchLabels: {app: settlement-reader}
  template:
    metadata:
      labels: {app: settlement-reader}
    spec:
      containers:
        - name: api
          image: example.invalid/settlement-reader@sha256:PLACEHOLDER
          ports: [{containerPort: 8080}]
          resources:
            requests: {cpu: 250m, memory: 256Mi}
          readinessProbe:
            httpGet: {path: /ready, port: 8080}
            initialDelaySeconds: 2
            periodSeconds: 5
          livenessProbe:
            httpGet: {path: /healthz, port: 8080}
            periodSeconds: 15
```

This is **not deployable as written**: the image digest is deliberately a placeholder. The readiness path is a design choice, not a claim about `sfx-springboot`'s current endpoint. A GKE/Autopilot workload must also satisfy its resource and security admission rules.

## Predict — what did Kubernetes actually prove?

- **A.** Every settlement lookup is healthy because all Pods are Ready.
- **B.** The readiness check is passing according to its own implemented predicate; we need to find out whether that predicate covers the customer-critical dependency.
- **C.** Restarting all Pods is the safe first action.

**Expected response:** B. Readiness must be designed and interpreted, not treated as a magic guarantee. Restarting before identifying the failure can hide useful evidence or amplify an outage.

## Compare — candidate production realizations

**GKE Autopilot vs Cloud Run:** Run a qualified stateless HTTP workload through both candidates. Compare request concurrency, startup, observability, runtime controls, security, deployments, reliability, cost and the operational capacity of the team. GKE is a valid learning objective without automatically becoming the long-term production decision.

**Helm upgrade vs Helm rollback:** A rollback can restore a previous Kubernetes release configuration. It cannot by itself reverse an already committed external settlement, undo an incompatible database migration, or prove that a user-facing service is restored.

## Fault schedules to exercise

1. The Service selector no longer matches the Pods; all Pods still report Ready.
2. A NetworkPolicy denies a required egress path.
3. A new deployment sets memory too low and is repeatedly OOMKilled.
4. A database schema migration is incompatible with the old binary; rollback restores old code but not old schema.
5. A retry storm overwhelms the backend after a transient error.

For each schedule, capture the earliest observation that would let an engineer reject a wrong hypothesis. Explain whether you should stop the rollout, route traffic away, recover the dependency, or leave the service read-only.

## Explain — from memory

“Walk a request from the customer to the Pod and back. For each hop, tell me what it knows about the customer's actual experience. Where would you put readiness, service-level monitoring, and the proof of reconciliation?”

## Check — principal review

The learner submits a request-path diagram, failure matrix, runtime decision, rollback limitation report, and proposed SLI. Any test that has not run must be labeled `PROPOSED`. No passing green dot is accepted as evidence without the associated execution record.

**Principal impact:** platform teams supply a repeatable deployment and diagnosis path. Product teams still specify what *their* service must deliver, while no longer inventing basic rollout and infrastructure safety mechanisms.

**Official basis:** https://docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview ; https://docs.cloud.google.com/kubernetes-engine/docs/best-practices ; https://helm.sh/docs/intro/using_helm/ ; https://docs.cloud.google.com/deploy/docs/overview
