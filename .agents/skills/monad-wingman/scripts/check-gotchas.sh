#!/bin/bash
set -e

# Monad Wingman: Check Solidity files for common gotchas
# Includes both EVM-universal checks and Monad-specific checks
# Usage: bash check-gotchas.sh [path]

SEARCH_PATH="${1:-.}"

echo "Monad Wingman: Scanning for common gotchas..." >&2
echo "   Path: $SEARCH_PATH" >&2
echo "" >&2

ISSUES_FOUND=0

# -------------------------------------------
# Monad-Specific Checks
# -------------------------------------------
echo "=== Monad-Specific Checks ===" >&2

# Check for evm_version = "prague" in foundry.toml
echo "Checking foundry.toml configuration..." >&2
TOML_FILE="$SEARCH_PATH/foundry.toml"
if [ -f "$TOML_FILE" ]; then
    if ! grep -q 'evm_version.*=.*"prague"' "$TOML_FILE" 2>/dev/null; then
        echo "WARNING: evm_version is not set to \"prague\" in foundry.toml -- required for Monad" >&2
        ISSUES_FOUND=$((ISSUES_FOUND + 1))
    else
        echo "  OK: evm_version = \"prague\" found" >&2
    fi

    if ! grep -q 'solc_version.*=.*"0\.8\.2[789]\|0\.8\.3' "$TOML_FILE" 2>/dev/null; then
        echo "WARNING: Solidity version may be below 0.8.27 -- Monad recommends 0.8.28" >&2
        ISSUES_FOUND=$((ISSUES_FOUND + 1))
    else
        echo "  OK: Solidity version 0.8.27+ found" >&2
    fi
else
    echo "  INFO: No foundry.toml found at $TOML_FILE" >&2
fi
echo "" >&2

# Check for --legacy flag usage in deploy scripts
echo "Checking for --legacy flag in scripts..." >&2
SCRIPT_FILES=$(find "$SEARCH_PATH" -name "*.sh" -o -name "Makefile" -o -name "*.json" 2>/dev/null | head -20 || true)
if [ -n "$SCRIPT_FILES" ]; then
    MISSING_LEGACY=$(echo "$SCRIPT_FILES" | xargs grep -l "forge script\|cast send" 2>/dev/null | xargs grep -L "\-\-legacy" 2>/dev/null || true)
    if [ -n "$MISSING_LEGACY" ]; then
        echo "WARNING: These files have forge script/cast send without --legacy flag:" >&2
        echo "$MISSING_LEGACY" >&2
        ISSUES_FOUND=$((ISSUES_FOUND + 1))
    fi
fi
echo "" >&2

# Check for gas limit awareness (very large gas values)
echo "Checking for gas limit issues..." >&2
GAS_ISSUES=$(grep -rn "gasleft()\|block\.gaslimit" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$GAS_ISSUES" ]; then
    echo "NOTE: gasleft() or block.gaslimit usage found -- verify gas assumptions work on Monad:" >&2
    echo "$GAS_ISSUES" >&2
    echo "" >&2
fi

# Check for 128KB contract size awareness
echo "Checking contract sizes..." >&2
if [ -d "$SEARCH_PATH/out" ]; then
    LARGE_CONTRACTS=$(find "$SEARCH_PATH/out" -name "*.json" -exec sh -c 'size=$(wc -c < "$1"); if [ "$size" -gt 131072 ]; then echo "$1: ${size} bytes"; fi' _ {} \; 2>/dev/null || true)
    if [ -n "$LARGE_CONTRACTS" ]; then
        echo "WARNING: Potentially large contract artifacts (>128KB compiled):" >&2
        echo "$LARGE_CONTRACTS" >&2
        ISSUES_FOUND=$((ISSUES_FOUND + 1))
    fi
fi
echo "" >&2

# Check for EIP-1559 assumptions
echo "Checking for EIP-1559 assumptions..." >&2
EIP1559=$(grep -rn "block\.basefee\|tx\.gasprice" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$EIP1559" ]; then
    echo "WARNING: EIP-1559 specific code found -- Monad uses legacy transactions:" >&2
    echo "$EIP1559" >&2
    echo "" >&2
    ISSUES_FOUND=$((ISSUES_FOUND + 1))
fi

# -------------------------------------------
# EVM-Universal Checks
# -------------------------------------------
echo "=== EVM-Universal Checks ===" >&2

# Check for potential infinite approvals
echo "Checking for infinite approvals (type(uint256).max)..." >&2
INFINITE_APPROVALS=$(grep -rn "type(uint256).max" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$INFINITE_APPROVALS" ]; then
    echo "WARNING: Infinite approvals found:" >&2
    echo "$INFINITE_APPROVALS" >&2
    echo "" >&2
    ISSUES_FOUND=$((ISSUES_FOUND + 1))
fi

# Check for tx.origin usage
echo "Checking for tx.origin usage..." >&2
TX_ORIGIN=$(grep -rn "tx.origin" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$TX_ORIGIN" ]; then
    echo "WARNING: tx.origin found (phishing vulnerability):" >&2
    echo "$TX_ORIGIN" >&2
    echo "" >&2
    ISSUES_FOUND=$((ISSUES_FOUND + 1))
fi

# Check for hardcoded decimals (1e18 patterns without context)
echo "Checking for hardcoded decimals assumptions..." >&2
HARDCODED_DECIMALS=$(grep -rn "1e18\|10\*\*18" "$SEARCH_PATH" --include="*.sol" 2>/dev/null | head -20 || true)
if [ -n "$HARDCODED_DECIMALS" ]; then
    echo "NOTE: Hardcoded 1e18 found - verify these are not decimal assumptions:" >&2
    echo "$HARDCODED_DECIMALS" >&2
    echo "" >&2
fi

# Check for state changes after external calls
echo "Checking for external calls..." >&2
EXTERNAL_CALLS=$(grep -rn "\.call{" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$EXTERNAL_CALLS" ]; then
    echo "NOTE: External calls found - verify CEI pattern:" >&2
    echo "$EXTERNAL_CALLS" >&2
    echo "" >&2
fi

# Check for missing ReentrancyGuard
echo "Checking for ReentrancyGuard usage..." >&2
HAS_EXTERNAL_CALLS=$(grep -l "\.call{" "$SEARCH_PATH" --include="*.sol" -r 2>/dev/null || true)
if [ -n "$HAS_EXTERNAL_CALLS" ]; then
    for file in $HAS_EXTERNAL_CALLS; do
        if ! grep -q "nonReentrant\|ReentrancyGuard" "$file" 2>/dev/null; then
            echo "WARNING: $file has external calls but no ReentrancyGuard" >&2
            ISSUES_FOUND=$((ISSUES_FOUND + 1))
        fi
    done
fi

# Check for getReserves (DEX spot price usage)
echo "Checking for DEX spot price usage..." >&2
DEX_PRICES=$(grep -rn "getReserves\|getSpotPrice" "$SEARCH_PATH" --include="*.sol" 2>/dev/null || true)
if [ -n "$DEX_PRICES" ]; then
    echo "WARNING: DEX spot price usage found (flash loan vulnerable):" >&2
    echo "$DEX_PRICES" >&2
    echo "" >&2
    ISSUES_FOUND=$((ISSUES_FOUND + 1))
fi

# Check for forge create usage (should use forge script on Monad)
echo "Checking for forge create usage..." >&2
FORGE_CREATE=$(grep -rn "forge create" "$SEARCH_PATH" --include="*.sh" --include="*.md" --include="Makefile" 2>/dev/null || true)
if [ -n "$FORGE_CREATE" ]; then
    echo "WARNING: 'forge create' found -- use 'forge script' instead on Monad:" >&2
    echo "$FORGE_CREATE" >&2
    echo "" >&2
    ISSUES_FOUND=$((ISSUES_FOUND + 1))
fi

echo "---" >&2
if [ $ISSUES_FOUND -eq 0 ]; then
    echo "No obvious gotchas found!" >&2
else
    echo "Found $ISSUES_FOUND potential issues to review" >&2
fi
echo "" >&2

# Output JSON for machine parsing
echo "{\"issues_found\": $ISSUES_FOUND, \"path\": \"$SEARCH_PATH\"}"
