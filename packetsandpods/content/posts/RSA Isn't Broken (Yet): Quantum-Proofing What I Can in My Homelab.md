---
title: "RSA Isn't Broken (Yet): Quantum-Proofing What I Can in My Homelab"
date: 2026-12-04T12:00:00-07:00
lastmod: 2026-12-04T12:00:00-07:00
draft: true
summary: "Post-quantum SSH keys, moving SOPS to post-quantum age keys, and what's coming for TLS."

tags: ["Kubernetes", "Linux", "Security"]
categories: ["Cloud"]

lightgallery: true
---

<!-- Intro: the RSA-2048 rumor (unverified), why act anyway, scope.
     Note that the new algorithms could also fall. -->

## What's actually at risk

<!-- Table: key exchange, signatures, encryption at rest.
     Harvest-now-decrypt-later applies to key exchange and encryption; signatures face future forgery.
     SHA and symmetric ciphers are a different case. -->

## SSH

<!-- Check key exchange is mlkem768x25519-sha256.
     Generate mldsa44-ed25519 user and host keys (OpenSSH 10.6+).
     Run alongside old keys, test, remove.
     Gotchas: older clients, appliances, Git hosts, Talos has no SSH. -->

## SOPS: swapping to a post-quantum age key

<!-- Current setup.
     Check SOPS version, locally and in Flux.
     age-keygen -pq.
     Make the new private key available for decryption BEFORE re-encrypting.
     Replace the recipient in .sops.yaml (no mixing classic and PQ).
     sops updatekeys, then sops rotate. Test on a throwaway secret first.
     Verify, retire old key, keep an offline backup.
     Gotchas: larger files. -->

## What re-encrypting doesn't fix

<!-- Old ciphertext stays in Git history. Change the actual secret values. -->

## Merkle Tree Certificates: what's coming for TLS

<!-- Why PQ signatures bloat the handshake.
     How inclusion proofs help (Mermaid diagram).
     MTCs work within TLS, not instead of it.
     Current status, what I'm not deploying yet. -->

## What I'd tell someone doing this

<!-- Checklist, what broke, what to revisit. -->
