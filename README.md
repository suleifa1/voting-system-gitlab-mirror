# 🗳️ Voting System — GitOps on Kubernetes

> A production-grade, cloud-native polling application deployed with **GitOps principles** using **ArgoCD**, **Helm**, and **GitLab CI/CD** on a bare-metal **Kubernetes (k0s)** cluster running on Raspberry Pi (ARM64).

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        GitLab                               │
│   ┌──────────────┐        ┌───────────────────────────────┐ │
│   │  Source Repo │──CI───▶│  Container Registry (images)  │ │
│   │  (dev/stg/   │        └───────────────────────────────┘ │
│   │   main)      │──CD───▶ updates ArgoHelm branch          │
│   └──────────────┘                    │                     │
└───────────────────────────────────────│─────────────────────┘
                                        │ pull
                              ┌─────────▼───────────┐
                              │      ArgoCD         │
                              │  (reconcile loop)   │
                              └─────────┬───────────┘
                                        │ sync
                    ┌───────────────────┼───────────────────┐
                    ▼                   ▼                   ▼
              ┌──────────┐       ┌──────────┐       ┌──────────┐
              │   dev    │       │ staging  │       │   prod   │
              │namespace │       │namespace │       │namespace │
              └──────────┘       └──────────┘       └──────────┘
                    │                   │                   │
              ┌─────▼───────────────────▼───────────────────▼──────┐
              │         Kubernetes (k0s) — Raspberry Pi ARM64      │
              │   CockroachDB (StatefulSet) · Backend · Frontend   │
              └────────────────────────────────────────────────────┘
```

### Application Stack

| Layer       | Technology                                |
|-------------|-------------------------------------------|
| Frontend    | Next.js 14, React 18, TypeScript          |
| Backend     | Python 3.11, FastAPI, SQLAlchemy, Alembic |
| Database    | CockroachDB (3-node distributed cluster)  |
| Auth        | JWT (Bearer token), bcrypt                |
| Packaging   | Docker (multi-stage builds, ARM64)        |
| Orchestration | Kubernetes k0s                          |
| GitOps CD   | ArgoCD (App of Apps pattern)              |
| CI Pipeline | GitLab CI                                 |
| Load Balancing | MetalLB + NGINX Ingress Controller     |
| Secrets     | Kubernetes Secrets + Sealed Secrets (prod)|
| Config Mgmt | Helm 3                                    |

---

## 🔄 GitOps Workflow

This project strictly follows the **GitOps model** — Git is the single source of truth. No pipeline ever touches the cluster directly.

```
git push → dev branch
    └─▶ GitLab CI: test → build image → push to registry
                                      → update values-dev.yaml in ArgoHelm branch
                                              └─▶ ArgoCD: auto-sync → rolling update in dev namespace
                                              └─▶ Auto Merge Request: dev → staging

merge dev → staging
    └─▶ GitLab CI: test → build image → push to registry
                                      → update values-staging.yaml in ArgoHelm branch
                                              └─▶ ArgoCD: auto-sync → rolling update in staging namespace

git tag v1.0.0
    └─▶ GitLab CI: build release image
                                      → manual update of values-prod.yaml in ArgoHelm branch
                                              └─▶ ArgoCD: manual sync required → rolling update in prod namespace
```

### Environments

| Environment | Sync Policy | Replicas (BE/FE) | Image Tag Format  |
|-------------|-------------|------------------|-------------------|
| `dev`       | Automatic   | 1 / 1            | `dev-<sha>`       |
| `staging`   | Automatic   | 2 / 2            | `staging-<sha>`   |
| `prod`      | **Manual**  | 3 / 3            | `v1.2.3` (semver) |

---

## 📁 Repository Structure

```
voting-system-gitops/
├── src/
│   ├── backend/          # FastAPI application
│   │   ├── src/          # API endpoints, models, schemas
│   │   ├── alembic/      # Database migrations
│   │   └── tests/        # pytest unit tests
│   └── frontend/         # Next.js application
│
├── k8s/                  # Raw Kubernetes manifests
│   ├── cockroachdb/      # StatefulSet, Services, PVCs
│   ├── backend/          # Deployment, Service, HPA
│   ├── frontend/         # Deployment, Service
│   ├── ingress/          # NGINX Ingress rules
│   └── monitoring/       # Prometheus / Grafana
│
├── ci/                   # Modular GitLab CI definitions
│   ├── build.yml         # Docker build & push (ARM64)
│   ├── test.yml          # pytest, linting
│   ├── promote.yml       # Auto Merge Request dev→staging
│   ├── update-gitops.yml # Update image tags in ArgoHelm
│   └── release.yml       # Semver release pipeline
│
├── scripts/              # Testing & ops scripts
│   ├── smoke-tests.sh    # Post-deploy smoke tests
│   ├── e2e-tests.sh      # End-to-end tests
│   └── k6-*.js           # k6 load testing scripts
│
└── .gitlab-ci.yml        # Main CI entrypoint
```

---

## 🚀 Key Features

- **Full GitOps implementation** — cluster state is always derived from Git. No `kubectl apply` in pipelines.
- **App of Apps pattern** — single ArgoCD root `Application` manages all environments declaratively.
- **Self-healing** — ArgoCD automatically reverts manual cluster changes (`selfHeal: true`).
- **Native ARM64 builds** — Docker images built natively on Raspberry Pi runner (no QEMU emulation).
- **Drift detection** — ArgoCD continuously compares desired (Git) vs actual (cluster) state.
- **Secure secrets** — plaintext secrets never committed. Production uses Sealed Secrets (encrypted, cluster-bound).
- **Rollback in 1 command** — `git revert` + ArgoCD sync, fully auditable in Git history.
- **Distributed database** — CockroachDB 3-node cluster with automatic failover and per-environment SQL schemas.
- **Load testing** — k6 scripts for performance validation of auth flows and API endpoints.

---

## ✅ Demonstrated GitOps Scenarios

| # | Scenario | Implementation |
|---|----------|----------------|
| a | Continuous deployment to dev | Auto-sync on every push to `dev` branch |
| b | Release to staging | Merge Request `dev → staging` triggers CI + ArgoCD auto-sync |
| c | Production release | Manual `values-prod.yaml` update + ArgoCD manual sync |
| d | Production rollback | `git revert` on ArgoHelm branch + manual ArgoCD sync |

---

## 🧪 Testing

```bash
# Unit tests (run in CI automatically)
pytest src/backend/tests/

# Smoke tests after deployment
./scripts/smoke-tests.sh

# End-to-end tests
./scripts/e2e-tests.sh

# Load test (k6)
./scripts/run-k6-load-test.sh
```

---

## 🔐 Security Model

- CI pipeline has **no access to the cluster** — only writes to Git.
- Only ArgoCD (running inside the cluster) applies changes to Kubernetes.
- Each environment runs in an isolated **Kubernetes namespace**.
- Each namespace has its own **imagePullSecret** for the container registry.
- Production secrets encrypted with **Sealed Secrets** (asymmetric encryption, cluster-bound).
- Containers run as **non-root users** (`appuser`, `nextjs`).
- Production ArgoCD Application has **no `automated` sync policy** — every deploy requires explicit human approval.

---

## 📊 Infrastructure

- **Cluster:** k0s on 5× Raspberry Pi 4 (ARM64)
- **Load Balancer:** MetalLB (L2 mode) — assigns dedicated external IPs per environment
- **Ingress:** 3 separate NGINX Ingress Controller instances (one per environment)
- **Database:** CockroachDB 3-node StatefulSet, shared cluster, per-env SQL schemas (`dev`, `staging`, `prod`)
- **CI Runner:** Self-hosted GitLab Runner on cluster node (Docker executor, ARM64 native)

---

## 📝 License

Academic project — Bachelor's Thesis, University of West Bohemia (ZČU), Faculty of Applied Sciences (FAV), 2026.
