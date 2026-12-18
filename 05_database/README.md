# 05_database — MySQL 8 Database Architecture

Canonical relational schema, seed data, Mermaid Entity-Relationship diagrams, and table documentation for the **FR8Pulse Logistics Marketplace**.

## Structure
- `schema/001_fr8_logistics_schema.sql` — Complete MySQL 8 DDL with foreign keys, composite indexes, unique constraints, and check constraints across all 41 core logistics, RBAC, tracking, and Razorpay financial tables.
- `seeders/001_fr8_seed_data.sql` — Reference MySQL seed data covering RBAC roles/permissions, FR8 truck catalog (`vehicle_types`), popular Indian industrial freight corridors (`routes_catalog`), pricing rules, CMS content, and demo marketplace entities.
- `diagrams/ERD.mmd` — Mermaid ER diagram detailing core entities and cardinalities.
- `documentation/TABLE_DICTIONARY.md` — Column-level reference and indexing rationale.

> **Note:** Laravel migrations in `04_backend_api/database/migrations/` remain the authoritative runtime source of truth for application deployments (`php artisan migrate --seed`). The SQL scripts here mirror the exact MySQL 8 production schema for DBAs, Docker initialization, and documentation.
