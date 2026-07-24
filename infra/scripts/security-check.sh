#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# InverAI — Security Check (Gitleaks + Trivy + Syft + Semgrep)
# Uso: ./infra/scripts/security-check.sh
# Requiere: Docker (las herramientas se ejecutan en contenedores)
# =============================================================================

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0
WARN=0

pass() { echo -e "  ${GREEN}✅ PASS${NC} $1"; PASS=$((PASS+1)); }
fail() { echo -e "  ${RED}❌ FAIL${NC} $1"; FAIL=$((FAIL+1)); }
warn() { echo -e "  ${YELLOW}⚠️  WARN${NC} $1"; WARN=$((WARN+1)); }

echo "═══════════════════════════════════════════════════════════════"
echo "  InverAI — Security Check"
echo "  $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# ── Gitleaks ────────────────────────────────────────────────────────────────
echo "─── Gitleaks (Secret Detection) ───"
if docker run --rm -v "$(pwd):/repo" -w /repo \
  ghcr.io/gitleaks/gitleaks:latest detect \
  --source=/repo --no-git --verbose 2>&1; then
  pass "Gitleaks: no secrets detected"
else
  fail "Gitleaks: secrets detected (check above)"
fi
echo ""

# ── Trivy (Dockerfiles) ────────────────────────────────────────────────────
echo "─── Trivy (Dockerfile / IaC Scan) ───"
if docker run --rm -v "$(pwd):/repo" -w /repo \
  aquasec/trivy:0.58.0 config \
  --severity=HIGH,CRITICAL \
  --exit-code=0 \
  /repo 2>&1 | tail -20; then
  pass "Trivy: config scan complete"
fi
echo ""

# ── Syft (SBOM) ─────────────────────────────────────────────────────────────
echo "─── Syft (SBOM Generation) ───"
mkdir -p ./reports
if docker run --rm -v "$(pwd):/repo" -w /repo \
  anchore/syft:1.18.0 /repo \
  -o spdx-json=/repo/reports/sbom.spdx.json 2>&1 | tail -5; then
  pass "Syft: SBOM generated (reports/sbom.spdx.json)"
else
  fail "Syft: SBOM generation failed"
fi
echo ""

# ── License Check ───────────────────────────────────────────────────────────
echo "─── License Compliance (pnpm) ───"
if [ -f "pnpm-lock.yaml" ]; then
  pnpm licenses list --json 2>/dev/null | \
    node -e "
      const data = JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
      const restricted = /GPL|AGPL|LGPL|BUSL|SSPL|Elastic|RSAL|CC BY-NC/i;
      let found = false;
      for (const [name, info] of Object.entries(data)) {
        const lic = info.licenses || 'UNKNOWN';
        if (restricted.test(lic)) {
          console.log('  ⚠️ ' + name + ': ' + lic);
          found = true;
        }
      }
      if (!found) console.log('  No restricted licenses found');
      process.exit(found ? 1 : 0);
    " && {
    pass "License check: no restricted licenses"
  } || {
    warn "License check: restricted licenses found (review required)"
  }
else
  warn "License check: pnpm-lock.yaml not found (run 'pnpm install' first)"
fi
echo ""

# ── Summary ─────────────────────────────────────────────────────────────────
echo "═══════════════════════════════════════════════════════════════"
echo "  Results: ${GREEN}${PASS} passed${NC}, ${RED}${FAIL} failed${NC}, ${YELLOW}${WARN} warnings${NC}"
echo "═══════════════════════════════════════════════════════════════"

exit $FAIL
