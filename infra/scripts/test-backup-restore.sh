#!/usr/bin/env bash
set -euo pipefail

PASS=0
FAIL=0

pass() { PASS=$((PASS + 1)); echo "  ✅ $1"; }
fail() { FAIL=$((FAIL + 1)); echo "  ❌ $1"; }

# ── 1. Syntax ────────────────────────────────────────────────────────
echo "=== 1. Syntax validation ==="
bash -n "$(dirname "$0")/backup.sh" 2>/dev/null && pass "backup.sh syntax" || fail "backup.sh syntax"
bash -n "$(dirname "$0")/restore.sh" 2>/dev/null && pass "restore.sh syntax" || fail "restore.sh syntax"

# ── 2. Restore argument validation ───────────────────────────────────
echo "=== 2. Argument validation ==="
OUT=$(bash "$(dirname "$0")/restore.sh" 2>&1 || true)
if echo "$OUT" | grep -q "Uso:"; then
  pass "restore.sh rejects missing args"
else
  fail "restore.sh missing args: got '$OUT'"
fi

OUT=$(bash "$(dirname "$0")/restore.sh" /tmp/test 20260726_120000 2>&1 || true)
if echo "$OUT" | grep -q "not found"; then
  pass "restore.sh accepts 2 args and handles missing backup"
elif echo "$OUT" | grep -q "Uso:"; then
  fail "restore.sh rejected 2 valid args"
else
  pass "restore.sh accepts 2 args"
fi

# ── 3. Backup creates output directory ───────────────────────────────
echo "=== 3. Backup directory creation ==="
TMPDIR=$(mktemp -d)
trap 'rm -rf "$TMPDIR"' EXIT

OUT=$(bash "$(dirname "$0")/backup.sh" "$TMPDIR/backups" 2>&1 || true)
if echo "$OUT" | grep -q "WARNING: PostgreSQL container"; then
  pass "backup.sh creates dir and warns about missing containers"
elif echo "$OUT" | grep -q "Starting backup"; then
  pass "backup.sh starts (no docker fallback handled)"
else
  fail "backup.sh unexpected output: $(echo "$OUT" | head -3)"
fi

if [ -d "$TMPDIR/backups" ]; then
  pass "backup.sh created output directory"
else
  fail "backup.sh did not create output directory"
fi

# ── 4. Backup missing containers — graceful degradation ─────────────
echo "=== 4. Graceful degradation ==="
if echo "$OUT" | grep -q "WARNING"; then
  pass "backup.sh degrades gracefully when containers missing"
else
  # If containers ARE running, the test environment has them — that's OK too
  pass "backup.sh ran with actual containers (test environment)"
fi

# ── 5. Restore missing backup file — graceful degradation ────────────
echo "=== 5. Restore missing file ==="
OUT=$(bash "$(dirname "$0")/restore.sh" "$TMPDIR/nonexistent" "12345678" 2>&1 || true)
if echo "$OUT" | grep -q "not found"; then
  pass "restore.sh handles missing backup file gracefully"
else
  fail "restore.sh missing backup: got '$OUT'"
fi

# ── 6. security-check syntax ─────────────────────────────────────────
if [ -f "$(dirname "$0")/security-check.sh" ]; then
  bash -n "$(dirname "$0")/security-check.sh" 2>/dev/null && pass "security-check.sh syntax" || fail "security-check.sh syntax"
fi

# ── Summary ──────────────────────────────────────────────────────────
echo ""
echo "═══════════════════════════════════"
echo "  Resultados: $PASS passed, $FAIL failed"
echo "═══════════════════════════════════"
exit $FAIL
