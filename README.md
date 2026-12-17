[![REUSE status](https://api.reuse.software/badge/github.com/konfidence-project/example-app)](https://api.reuse.software/info/github.com/konfidence-project/example-app)

# Konfidence example app

A two-service app delivered through [Konfidence](https://github.com/konfidence-project/konfidence). Small enough to read end to end; every file is here to demonstrate one concept.

To run it on a local cluster, follow the [Quickstart](https://konfidence.cloud/docs/getting-started/quickstart.html).

## What it demonstrates

- **`X-Konfidence-Routing-Key` forwarding** between services — see `services/*/vectorid.*` and `services/interviews/src/candidatesClient.ts`.
- **Vector-scoped configuration via OpenFeature/OFREP.** Two release toggles:
  - `allow-video-slots` on `interviews` — whether `"video"` is an accepted slot type.
  - `enable-candidate-notes` on `candidates` — whether the `notes` field on a candidate is accepted.
- **Schema migrations as Konfidence tasks** — one per service, packaged as `cloud.konfidence.artifact.task.manifest` OCM resources and run as k8s Jobs.
- **OCM component descriptors** — one per service, one for the vector.
- **Two deployer types** — `candidates` ships as a Kustomize bundle, `interviews`
  as a Helm chart, so both Konfidence deployers (`kustomize.konfidence.cloud`
  and `helm.konfidence.cloud`) are exercised.

## Next.js frontend

`services/web` is a single Next.js page on top of the two services: it lists
the scheduled interviews and has a form to schedule one. The two feature flags
decide which form fields it shows. It is packaged like the other services,
with a checked-in Dockerfile, Helm chart, OCM constructors and
`build-and-push.sh`.

One `next build` produces two OCM components with the same version:

- `web`: the Node.js server, as an image and a Helm chart (`helm.konfidence.cloud`).
- `web-static`: the files under `/_next/static`, which a static content
  deployer uploads to a bucket (`s3.konfidence.cloud`).

The published vector `.github/vector/vector-constructor.yaml` includes both, so
a landscape needs a static content deployer. For a landscape without one, use
`.github/vector/vector-constructor.web-compute.yaml`. CI always publishes the
frontend. Locally it is opt-in: `WITH_WEB=1 ./hack/local-dev/02-pipeline.sh`.

`packages/next-devtools` is a demo of what a framework integration for
Konfidence could look like: server helpers that resolve services per vector,
and an opt-in devtools widget. It is not a supported product. See
[`services/web/README.md`](services/web/README.md) to develop and publish the
frontend.

## Flow

```
  POST /interviews {candidateId, slotTime, slotType}
     │
     ▼
  interviews (TypeScript)               ── OFREP ──▶  vector-data-service
     │ • allow-video-slots?
     │ • forwards X-Konfidence-Routing-Key
     ▼
  candidates (Go)                       ── OFREP ──▶  vector-data-service
     │ • enable-candidate-notes?
     │ • writes to Postgres
     ▼
  Postgres  (external, not part of the vector)
```

## Prerequisites

- CLI tools: `docker`, `kind`, `kubectl`, `helm`, `flux`, `ocm`, `python3`.
- A Kubernetes cluster with Konfidence installed — or run
  `hack/local-dev/01-setup-kind-cluster.sh` to create a local kind cluster with Konfidence.
- A container registry you can push to and the cluster can pull from.

`hack/local-dev/01-setup-kind-cluster.sh` provisions a Postgres for the app; a
production deployment would point `example-app-db-credentials` at a managed
database instead.

## Layout

```
example-app/
├── services/
│   ├── candidates/   # Go
│   ├── interviews/   # TypeScript / Node
│   └── web/          # Next.js frontend
├── packages/
│   └── next-devtools/ # demo: Next.js helpers and devtools for Konfidence
├── konfidence/
│   ├── project.yaml
│   ├── landscape.yaml
│   ├── registry-credentials.example.yaml
│   ├── vectortemplate.yaml
│   ├── stage.yaml
│   └── vectorpromotionconfig.yaml
├── LICENSE, LICENSES/, REUSE.toml
└── README.md
```

Each service directory holds its own source, Dockerfile, deployment manifests
(Kustomize bundle or Helm chart), OCM descriptor, migration image, and README.

## Deploy it

You need a Kubernetes cluster with Konfidence installed and an HTTPS OCI
registry you can push to and the cluster can pull from (Artifactory, GHCR, ...).

Export three variables before running the scripts:

| Variable            | What it is                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `REGISTRY`          | `host/org/repo` prefix the artifacts are published under. **No** `https://`, no trailing `/`. The path must be one you can push to. |
| `REGISTRY_USERNAME` | User for that registry. Step 01 prompts if unset.                                                                                   |
| `REGISTRY_PASSWORD` | Password or access token for that user. Step 01 prompts (silently) if unset.                                                        |

```bash
export REGISTRY=my-registry.example.com/my-org/example-app
export REGISTRY_USERNAME=my-user
export REGISTRY_PASSWORD=my-token

./hack/local-dev/01-setup-kind-cluster.sh              # kind + Konfidence + Project/Landscape/credentials/Postgres
./hack/local-dev/02-pipeline.sh                        # build + publish artifacts (imitates CI)
./hack/local-dev/03-apply-konfidence-resources.sh      # VectorTemplate + Stage + promotion
./hack/local-dev/99-teardown.sh                        # delete the kind cluster
```

The same `REGISTRY` value is used by all three steps. The scripts publish and
pull images and OCM artifacts under it, e.g. `$REGISTRY/candidates:$VERSION` and
`$REGISTRY//github.com/konfidence-project/example-app/vector`. `VERSION` is
optional and defaults to a unique `0.1.0-<shortsha>` (see [Publishing](#publishing)).

Generic `REGISTRY` examples:

| Registry              | `REGISTRY` value                                           |
| --------------------- | ---------------------------------------------------------- |
| GitHub Container Reg. | `ghcr.io/my-org/example-app`                               |
| Docker Hub            | `docker.io/my-user/example-app`                            |
| Artifactory           | `my-company.jfrog.io/my-repo/example-app`                  |
| Google Artifact Reg.  | `europe-docker.pkg.dev/my-project/my-repo/example-app`     |
| AWS ECR               | `123456789.dkr.ecr.eu-central-1.amazonaws.com/example-app` |

> While the required Konfidence fixes are unreleased, run
> `./hack/local-dev/01_temp_from_local.sh` instead of `01-setup-kind-cluster.sh` — it
> builds Konfidence from sibling checkouts (`../konfidence`, `../kubernetes-landscape-orchestrator`).

Step 01 sets up the _static_ resources — a Project (its own `kden-p-*`
namespace), a Landscape (a managed `kden-l-*` namespace) and the app's Postgres —
and creates the registry pull credentials. The cluster pulls artifacts and images
using a single
`registry-credentials` secret (see `konfidence/registry-credentials.example.yaml`);
step 01 creates it from `REGISTRY_USERNAME`/`REGISTRY_PASSWORD` in the three
namespaces that need it (`konfidence-system`, the project ns, the managed ns) and
maps the registry host to it via a `flux-deployer-configuration` ConfigMap.

Step 02 publishes the artifacts (see [Publishing](#publishing)). Step 03 applies
the _runtime_ resources — a VectorTemplate, an empty Stage, and a
VectorPromotionConfig that promotes the assembled vector into the Stage.
Konfidence reconciles the rest; the scripts don't deploy the workloads directly.

> No cluster yet? `./hack/local-dev/01-setup-kind-cluster.sh` spins up a kind cluster and
> installs Konfidence using the official quickstart installer.

## Publishing

Step 02 is the publish pipeline — the same thing CI runs. It is driven by two
variables and nothing else:

| Variable   | Default            | Meaning                                                                                                                                  |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `REGISTRY` | — (required)       | OCI repo prefix to publish under, e.g. `ghcr.io/my-org/example-app`.                                                                     |
| `VERSION`  | `0.1.0-<shortsha>` | Artifact version for images, chart, kustomization and OCM components. A unique value keeps re-runs idempotent (`kden` has no overwrite). |

`hack/local-dev/02-pipeline.sh` is a thin orchestrator that runs each service's
`services/<svc>/build-and-push.sh`. Each builds and pushes the service +
migration images, publishes the Kustomize bundle (`flux push artifact`) or Helm
chart (`helm push`), and pushes the OCM component with `kden artifact push`.
Credentials come from your `docker login` (a temporary OCM config points at
`~/.docker/config.json`; `~/.ocmconfig` is left untouched).

Run it against your own registry:

```bash
docker login my-registry.example.com
REGISTRY=my-registry.example.com/my-org/example-app ./hack/local-dev/02-pipeline.sh
```

Or in CI: the `Publish` workflow (`.github/workflows/publish.yaml`,
`workflow_dispatch`) publishes to `ghcr.io/<owner>/example-app` using the repo's
`GITHUB_TOKEN`, with `VERSION=0.1.0-<shortsha>`. It also assembles a release
**vector** (`.github/vector/vector-constructor.yaml`) that pins the just-published
component versions, including the frontend, so a quickstart can deploy the
vector directly.

## Notes

- **Service-to-service discovery** — `interviews` resolves the `candidates`
  address from the vector's deployment results via vector-data-service, so no
  address is hardcoded. Needs the platform's vector-data-service (feature
  toggles read from it too).
- **`X-Konfidence-Routing-Key`** is forwarded on every request. Set by KLO's
  activation route; apps read it from the header.

## Concepts, at a glance

| Concept                               | Where                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| OCM component                         | `services/*/ocm/component-constructor.yaml`                                                           |
| Deployer manifest                     | inline in `services/*/ocm/component-constructor.yaml` (kustomize for candidates, helm for interviews) |
| Migration task                        | `services/*/ocm/tasks/*/task-manifest.json`                                                           |
| Vector assembly                       | `hack/local-dev/manifests/vectortemplate.yaml`                                                        |
| Vector-scoped config                  | `hack/local-dev/manifests/vectortemplate.yaml` → `spec.vectorConfig.features`                         |
| OpenFeature client                    | `services/candidates/openfeature.go`, `services/interviews/src/openfeature.ts`                        |
| `X-Konfidence-Routing-Key` forwarding | `services/candidates/routingkey.go`, `services/interviews/src/{routingkey,candidatesClient}.ts`       |

## Support, Feedback, Contributing

This project is open to feature requests/suggestions, bug reports etc. via [GitHub issues](https://github.com/konfidence-project/example-app/issues).
Contribution and feedback are encouraged and always welcome.
For more information about how to contribute see our [Contribution Guidelines](https://github.com/konfidence-project/.github/blob/main/CONTRIBUTING.md).

## Security / Disclosure

If you find any bug that may be a security problem, please follow our instructions [in our security policy](https://github.com/konfidence-project/.github/blob/main/SECURITY.md) on how to report it. Please do not create GitHub issues for security-related doubts or problems.

## Code of Conduct

We as members, contributors, and leaders pledge to make participation in our community a harassment-free experience for everyone. By participating in this project, you agree to abide by its [Code of Conduct](https://github.com/konfidence-project/.github/blob/main/CODE_OF_CONDUCT.md) at all times.

## Licensing

Copyright 2026 SAP SE or an SAP affiliate company and konfidence contributors.
Please see our [LICENSES](LICENSES) for copyright and license information.
Detailed information including third-party components and their licensing/copyright information is available [via the REUSE tool](https://api.reuse.software/info/github.com/konfidence-project/example-app).
