---
title: "Goodbye Hypervisor: Moving My Talos Homelab to Bare Metal"
date: 2026-12-06T20:00:00-07:00
lastmod: 2026-12-06T20:00:00-07:00
draft: false
summary: "Rebuilding a three-node Talos homelab from Proxmox VMs onto bare metal with Terraform, Image Factory and SecureBoot: the final config and everything that went sideways."

tags: ["Kubernetes", "Talos", "Terraform"]
categories: ["Cloud"]

featuredImage: "/images/4-talos-bare-metal/talos-bare-metal-banner.webp"
images: ["/images/4-talos-bare-metal/talos-bare-metal-banner.webp"]

lightgallery: true
---

For a while my cluster was three Talos VMs on two Proxmox hosts. It worked, but anything close to the hardware got awkward. The Intel iGPU for Plex had to be passed through to a VM, Kata Containers wanted nested virtualization, and every box had two operating systems to patch. That's a strange thing to sign up for when the whole point of Talos is that I don't patch operating systems.

So I bought a third machine for the control plane, wiped both Proxmox hosts, and rebuilt on bare metal. Same IPs, same hostnames, same Flux repo. It took a Sunday afternoon, some debugging, and four cups of coffee. 

## The plan: fresh install, with gates

Everything I care about is already in Git, so instead of migrating etcd I did a fresh install and let Flux rebuild the cluster. The rule: the cluster is disposable, my data is not. I skipped a rehearsal and put gates in the order of operations instead. Control plane first and healthy, then worker one, then worker two, and only then Flux.

- **control-plane**: a new HP ProDesk Mini (i3-10100T) at 192.168.1.19
- **worker-01**: the old `severen` host (i5-12450H, Intel iGPU) at .20
- **worker-02**: the old `imre` host (Ryzen 7 5825U, Realtek NICs) at .15

## Terraform: one map, three nodes

I deleted the Proxmox provider and the copy-pasted VMs, and described the three machines in one map that everything else is generated from:

```hcl
locals {
  nodes = {
    worker-01 = {
      role       = "worker"
      ip         = var.talos_worker_01_ip_addr
      hostname   = "intel-worker-1"
      cpu_vendor = "intel"
      extensions = ["siderolabs/i915", "siderolabs/kata-containers"]
      # Selectors, not /dev/vda and eth0: bare-metal names are not stable
      install_disk      = "disk.transport == \"nvme\""
      wipe_install_disk = true
      nic               = { hardwareAddr = "e0:51:d8:16:ad:eb" }
      labels            = { "hardware.type" = "intel-gpu" }
    }
    # control-plane and worker-02 look the same, with their own hardware
  }
}
```

From that map, `image_factory.tf` builds one Image Factory schematic per node, with the right microcode, GPU driver, Kata and firmware, plus the matching SecureBoot ISO and installer image. I only have one USB stick, so a `var.enabled_nodes` list lets me bring nodes up one at a time. The state now lives in a versioned S3 bucket on my TrueNAS box, because I've lost Terraform state before and didn't want to do that again.

## The config that validated and still didn't work

`terraform plan` was happy. `talosctl validate` on the rendered machine config found nine errors. Talos 1.14 splits its config into separate documents (`HostnameConfig`, `KubeletConfig`, `KubeProxyConfig` and so on), and setting the same thing through the old `machine.*` fields conflicts with them. To Terraform the machine config is just a string, so it can't tell. Each setting got its own document patch.

The lesson is to validate the artifact with the tool that consumes it. A green plan only tells you Terraform is happy.

## SecureBoot is a small adventure

- **Ventoy doesn't work.** The node booted, but `securitystate` said `false`, and later the firmware refused the image outright. Writing the ISO straight to the stick with `dd` works.
- **The firmware has to be in setup mode.** On the HP I cleared the SecureBoot keys and unchecked "Enable MS UEFI CA key".
- **You have to catch the boot menu.** systemd-boot waits about ten seconds for you to pick `Enroll Secure Boot keys: auto`. Miss it and it boots without enrolling, and nothing tells you.

`talosctl get securitystate --insecure` is the only check I trust. The green checkmark on the node's screen isn't.

## The health check that waited on Flux

Terraform's health check hung, with the API server showing `N/A`. I blamed Cilium for a few minutes, which was wrong. The actual cause was a single pending certificate request:

```
csr-rzhrt   kubernetes.io/kubelet-serving   system:node:control-plane   Pending
```

My config turns on `rotate-server-certificates`, so each kubelet asks the cluster to sign its serving certificate. The thing that approves those requests is deployed by Flux. Flux comes after Terraform, and Terraform was waiting for a cluster that couldn't be healthy without it. I approved each node's first request by hand, after checking the requestor was the node itself, and Flux took over from there.

## Flux, and things that started too early

I run image automation, so the bootstrap command needs more than the defaults:

```bash
flux bootstrap github --owner=jgrove90 --repository=homelab --personal \
  --branch=main --path=kubernetes/clusters/home/flux-system \
  --components-extra=image-reflector-controller,image-automation-controller \
  --read-write-key
```

Without `--components-extra`, Flux commits a `gotk-components.yaml` without the image controllers and automation silently stops. Without `--read-write-key`, the automation can't push its branch.

Once Flux was running, a few things looked broken that were just ordering:

- **Hubble Relay** waited on a secret from cert-manager, which didn't exist yet. Helm failed once in the meantime, and Flux marked the HelmRelease `Stalled` and stopped retrying. A forced reconcile fixed it.
- **The Gateway never got an address**, because Cilium's operator only checks for the Gateway API CRDs at startup, and they arrived later. Restarting the operator fixed it.
- **The CloudNativePG operator and my Postgres `Cluster` resources** lived in the same Kustomization. Flux dry-runs the whole set first, the `Cluster` kind doesn't exist until the operator installs it, and so nothing applied. It had worked for months only because the old cluster already had the operator. The operator now gets its own Kustomization with `wait: true`.

The L2 announcement policy also still matched my old Proxmox NIC name, `^ens18$`, so no LoadBalancer IP would have been announced. I caught that one before it mattered.

## What I'd tell someone doing this

- **Validate the artifact, not the wrapper.** Run `talosctl validate`.
- **A health gate can wait on something only the next stage creates.** Know what your first stage needs from the second.
- **Check that your backup contains the thing.**
- **Keep an operator and its custom resources in separate Kustomizations.**
- **Anything a controller checks once at startup won't notice later changes.**

## Where it landed

Three nodes with SecureBoot on, built from image schematics I can regenerate from Terraform. Flux reconciled all nineteen Kustomizations, 55 pods are running, and the databases came back with their data. Still on my list: testing Plex hardware transcoding, a `RuntimeClass` for Kata, and cleaning up old `pgdata_…` folders on the NAS.

Let's be honest, this is a homelab made for tinkering, not production. But rebuilding it from nothing in a afternoon, with the data intact, is the best proof I've had that the "disposable" part of Talos and GitOps isn't just a slogan. If you want to try it, start with the [Talos Image Factory](https://factory.talos.dev/) and the docs at https://www.talos.dev.
