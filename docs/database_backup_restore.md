# CivicPulse – Database Backup, Restore & Disaster Recovery Guide

This operational manual documents production backup, restoration, spatial index integrity validation, and disaster recovery procedures for CivicPulse's PostgreSQL + PostGIS database.

---

## 1. Architectural Overview

CivicPulse uses PostgreSQL 16+ with the **PostGIS 3.4+** spatial extension. The database maintains:
- Core relational entities (`users`, `complaints`, `complaint_status_history`, `notifications`).
- Geospatial geometry columns (`coordinates` in `EPSG:4326` with GIST spatial indexing).
- Algorithmic telemetry (`urgency_score`, `duplicate_status`, `similarity_score`).

---

## 2. Production Backup Procedures

### 2.1 Full Logical Backup (Recommended: Custom Compressed Format)
The custom format (`-Fc`) is compressed, flexible, and allows selective object restoration via `pg_restore`:

```bash
# Set environment variables
export PGPASSWORD="your_secure_db_password"
BACKUP_TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="civicpulse_backup_${BACKUP_TIMESTAMP}.dump"

# Execute pg_dump with PostGIS geometry preservation
pg_dump \
  -h your_db_host.neon.tech \
  -p 5432 \
  -U postgres \
  -d civicpulse_db \
  -Fc \
  -b \
  -v \
  -f "${BACKUP_FILE}"

echo "Backup complete: ${BACKUP_FILE}"
```

### 2.2 Plain Text SQL Backup (Alternative)
Useful for human-readable inspection or diffing migrations:

```bash
pg_dump \
  -h your_db_host.neon.tech \
  -p 5432 \
  -U postgres \
  -d civicpulse_db \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  -f "civicpulse_backup_${BACKUP_TIMESTAMP}.sql"
```

---

## 3. Database Restoration Procedures

### 3.1 Preparing the Target Database
Ensure PostGIS is activated on the target database before restoring tables:

```sql
-- Connect to the target database as superuser or admin
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

### 3.2 Restoring from Compressed Dump (`.dump`)
Use `pg_restore` with multi-threaded execution for fast recovery:

```bash
export PGPASSWORD="your_target_db_password"

# Restore full database schema and data
pg_restore \
  -h target_db_host.neon.tech \
  -p 5432 \
  -U postgres \
  -d civicpulse_db \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  -v \
  civicpulse_backup_20261128_120000.dump
```

### 3.3 Restoring from Plain SQL (`.sql`)
```bash
psql -h target_db_host.neon.tech -U postgres -d civicpulse_db -f civicpulse_backup_20261128_120000.sql
```

---

## 4. Post-Restore Verification Checklist

After restoring the database, run the following verification queries to ensure spatial and relational integrity:

### 1. Spatial Extension & Geometry Verification
```sql
SELECT postgis_full_version();

SELECT 
    f_table_name, 
    f_geometry_column, 
    coord_dimension, 
    srid, 
    type 
FROM geometry_columns 
WHERE f_table_name = 'complaints';
```
*Expected: `srid = 4326`, `type = POINT`, `coord_dimension = 2`.*

### 2. Spatial Index Health
```sql
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'complaints' AND indexdef ILIKE '%gist%';
```
*Expected: `idx_complaints_coordinates` using `gist (coordinates)`.*

### 3. Alembic Migration Consistency
Verify the restored database matches the application's migration head:

```bash
cd backend
alembic current
```
*Expected output: `b21e847c9201 (head)`.*

---

## 5. Automated Daily Backup Script (Cron / CI/CD)

```bash
#!/usr/bin/env bash
# backup_civicpulse.sh - Daily automated backup script

set -euo pipefail

BACKUP_DIR="/var/backups/civicpulse"
mkdir -p "${BACKUP_DIR}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_PATH="${BACKUP_DIR}/civicpulse_${TIMESTAMP}.dump"

echo "[$(date)] Starting CivicPulse database backup..."
pg_dump "${DATABASE_URL}" -Fc -f "${BACKUP_PATH}"

# Retain backups for 14 days, delete older files
find "${BACKUP_DIR}" -type f -name "civicpulse_*.dump" -mtime +14 -delete

echo "[$(date)] Backup completed successfully: ${BACKUP_PATH}"
```
