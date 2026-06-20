#!/bin/bash
set -e

# Monad Wingman: Initialize Project
# Usage: bash init-project.sh [project-name] [workflow]
# workflow: "foundry" (default) or "scaffold"

PROJECT_NAME="${1:-my-monad-project}"
WORKFLOW="${2:-foundry}"

echo "Monad Wingman: Initializing Project" >&2
echo "   Project: $PROJECT_NAME" >&2
echo "   Workflow: $WORKFLOW" >&2
echo "" >&2

case "$WORKFLOW" in
    foundry|forge)
        # Check if forge is available
        if ! command -v forge &> /dev/null; then
            echo "Error: forge not found. Please install Foundry:" >&2
            echo "   curl -L https://foundry.paradigm.xyz | bash" >&2
            echo "   foundryup" >&2
            exit 1
        fi

        # Check if directory already exists
        if [ -d "$PROJECT_NAME" ]; then
            echo "Error: Directory '$PROJECT_NAME' already exists" >&2
            exit 1
        fi

        # Create Foundry project
        echo "Creating Foundry project..." >&2
        forge init "$PROJECT_NAME"

        cd "$PROJECT_NAME"

        # Configure foundry.toml for Monad
        cat > foundry.toml << 'TOML'
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc_version = "0.8.28"
evm_version = "prague"

[rpc_endpoints]
monad_testnet = "https://testnet-rpc.monad.xyz"
monad_mainnet = "https://rpc.monad.xyz"
TOML

        echo "" >&2
        echo "Project created successfully!" >&2
        echo "" >&2
        echo "Next steps:" >&2
        echo "   1. cd $PROJECT_NAME" >&2
        echo "   2. Write contracts in src/" >&2
        echo "   3. Write tests in test/" >&2
        echo "   4. Write deploy script in script/" >&2
        echo "   5. forge test                     # Test locally" >&2
        echo "   6. forge script script/Deploy.s.sol \\" >&2
        echo "        --rpc-url https://testnet-rpc.monad.xyz \\" >&2
        echo "        --broadcast --legacy          # Deploy to Monad testnet" >&2
        echo "" >&2
        echo "Key Monad settings:" >&2
        echo "   - EVM version: prague" >&2
        echo "   - Solidity: 0.8.28" >&2
        echo "   - Always use --legacy flag for Monad transactions" >&2
        echo "   - Always use forge script (not forge create)" >&2
        echo "   - Testnet RPC: https://testnet-rpc.monad.xyz" >&2
        echo "   - Mainnet RPC: https://rpc.monad.xyz" >&2

        # Output JSON for machine parsing
        echo "{\"status\": \"success\", \"project\": \"$PROJECT_NAME\", \"workflow\": \"foundry\", \"path\": \"$(pwd)\"}"
        ;;

    scaffold|scaffold-monad)
        # Check if git is available
        if ! command -v git &> /dev/null; then
            echo "Error: git not found. Please install Git." >&2
            exit 1
        fi

        # Check if directory already exists
        if [ -d "$PROJECT_NAME" ]; then
            echo "Error: Directory '$PROJECT_NAME' already exists" >&2
            exit 1
        fi

        # Clone Scaffold-Monad Foundry
        echo "Cloning Scaffold-Monad Foundry..." >&2
        git clone https://github.com/monad-developers/scaffold-monad-foundry.git "$PROJECT_NAME"

        cd "$PROJECT_NAME"

        echo "" >&2
        echo "Project created successfully!" >&2
        echo "" >&2
        echo "Next steps:" >&2
        echo "   1. cd $PROJECT_NAME" >&2
        echo "   2. yarn install" >&2
        echo "   3. yarn chain       # Terminal 1: Start local Anvil" >&2
        echo "   4. yarn deploy      # Terminal 2: Deploy contracts" >&2
        echo "   5. yarn start       # Terminal 3: Start frontend" >&2
        echo "" >&2
        echo "To deploy to Monad testnet:" >&2
        echo "   yarn deploy --network monadTestnet" >&2
        echo "" >&2
        echo "Key Monad reminders:" >&2
        echo "   - Always use --legacy flag for Monad transactions" >&2
        echo "   - Testnet chain ID: 10143" >&2
        echo "   - Mainnet chain ID: 143" >&2
        echo "   - Native token: MON (18 decimals)" >&2

        # Output JSON for machine parsing
        echo "{\"status\": \"success\", \"project\": \"$PROJECT_NAME\", \"workflow\": \"scaffold-monad\", \"path\": \"$(pwd)\"}"
        ;;

    *)
        echo "Error: Unknown workflow '$WORKFLOW'" >&2
        echo "Usage: bash init-project.sh [project-name] [foundry|scaffold]" >&2
        exit 1
        ;;
esac
