# Indexability sprint 01 — 2026-12-18

Base: 6ef5079882b7e730d8fef3b92cbe2890d7cf2fcf.

Normalize Element canonical slugs consistently with the discovery adapter; retain legacy routes; preserve sitemap priority and newest supplied modification date for duplicate URLs; add regression tests.

No mass redirects, no changes to noindex policy, no invented modification dates. Production HTTP/HTML checks, catalog mapping, build and Vitest execution are pending. This change does not establish indexing or ranking improvement.
