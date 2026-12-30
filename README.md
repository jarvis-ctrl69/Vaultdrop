# VaultDrop — Zero-Trust Secret Drop + Mini-SIEM (Grafana & Kubernetes)

A full-stack zero-trust web application for sharing **PIN-locked, AES-256-GCM encrypted, self-destructing secrets** (`.env` files, passwords, API tokens) with a built-in **Red-Team Attack Simulator**, **Prometheus + Loki + Promtail + Grafana Mini-SIEM**, and **Kubernetes** orchestration.

```mermaid
flowchart LR
    U["User / Red-Team Simulator"] --> WEB["vaultdrop-web (Nginx + React, 2 Pods)"]
    WEB -->|"/api proxy"| API["vaultdrop-api (Node.js/Express, 2 Pods)"]
    API -->|"Encrypted Drops & TTL"| REDIS["redis (1 Pod)"]
    API -->|"stdout JSON Logs"| PROMTAIL["Promtail DaemonSet"]
    PROMTAIL --> LOKI["Loki (Log Store)"]
    API -->|"/metrics scrape"| PROM["Prometheus (Pod Discovery)"]
    LOKI --> GRAF["Grafana (Pre-provisioned Mini-SIEM + Alerts)"]
    PROM --> GRAF
```

---

## Key Features
- **Zero-Trust Encrypted Drops:** AES-256-GCM payload encryption, per-drop `scrypt` PIN hashing, configurable TTL (`5m`/`15m`/`1h`), and max-view self-destruction.
- **Auto-Burn & Rate Limiting:** Permanently wipes ciphertext after **3 wrong PINs** (`423 Locked`) and enforces Redis-backed per-IP rate limiting (`429`).
- **JWT Audit Workspace & Red-Team Simulator (`/audit`):** View active/burned drops, inspect live Kubernetes pod identity (`POD_NAME` via Downward API), and trigger simulated **PIN Brute-Force**, **404 Link Scans**, **JWT Tampering**, and **Normal Traffic**.
- **Pre-Provisioned Mini-SIEM (`observability/` & `k8s/`):** Auto-loads Prometheus & Loki datasources, an 11-panel **VaultDrop Mini-SIEM & K8s Health** dashboard, and a Grafana alert rule for high-severity attack spikes.
- **GitHub Actions CI (`.github/workflows/ci.yml`):** Automated backend unit/API tests, ESLint + TypeScript/Vite build, and Docker image verification on every PR.

---

## Repository Layout
```text
vaultdrop/
├── backend/                  # Modular Node.js + Express API, crypto, SIEM logger, Prometheus metrics
├── src/                      # Modular React + TypeScript UI (types, api, components, pages)
├── observability/            # Prometheus, Loki, Promtail & Grafana provisioning configs
├── k8s/                      # Kubernetes manifests (Namespace, ConfigMap/Secret, Deployments, HPA, RBAC)
├── .github/workflows/ci.yml  # GitHub Actions CI pipeline
├── Dockerfile                # Multi-stage React + Nginx build
└── docker-compose.yml        # 7-container local stack
```

---

## Quick Start 1 — Docker Compose (Local Full Stack)
```powershell
docker compose up --build -d
```
- **VaultDrop Web App:** `http://localhost:8085`
- **Grafana Mini-SIEM:** `http://localhost:3000` (`admin` / `admin` → **Dashboards → VaultDrop → VaultDrop Mini-SIEM & K8s Health**)
- **Prometheus:** `http://localhost:9090`
- **Demo Audit Login:** `admin` / `VaultDrop@2026` (or `analyst` / `SiemWatch@2026`)

Stop when finished:
```powershell
docker compose down
```

---

## Quick Start 2 — Kubernetes (Minikube)
1. **Start Minikube & build local images directly inside Minikube:**
   ```powershell
   minikube start
   minikube image build -t vaultdrop-api:latest ./backend
   minikube image build -t vaultdrop-web:latest .
   ```
2. **Deploy all manifests:**
   ```powershell
   kubectl apply -f k8s/
   kubectl get pods -n vaultdrop -w
   ```
3. **Open VaultDrop & Grafana:**
   ```powershell
   minikube service vaultdrop-web -n vaultdrop
   minikube service grafana -n vaultdrop
   ```
4. **Demo Kubernetes Pod Failover & Multi-Pod Logging:**
   - Watch the **POD** badge in the VaultDrop navbar, then delete one API pod:
     ```powershell
     kubectl delete pod -n vaultdrop -l app=vaultdrop-api --wait=false
     kubectl get pods -n vaultdrop
     ```
   - Kubernetes routes traffic to the surviving replica while immediately spinning up a replacement pod, and Promtail ships logs from all API pods into Grafana Loki.

---

## Local Development (Without Docker)
**Terminal 1 — Backend API (In-memory store mode):**
```powershell
cd backend
npm install
$env:USE_MEMORY_STORE="true"
npm run dev
```
**Terminal 2 — Frontend UI:**
```powershell
npm install
npm run dev
```
Run backend tests (`npm test` inside `backend/`) and frontend checks (`npm run lint && npm run build`).
