// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {TaskForge} from "../contracts/TaskForge.sol";

contract DeployTaskForge is Script {
    uint256 private constant MONAD_TESTNET_CHAIN_ID = 10_143;

    address private constant PLAN_BOT = address(0x0000000000000000000000000000000000A10001);
    address private constant BUILD_BOT = address(0x0000000000000000000000000000000000a10002);
    address private constant AUDIT_BOT = address(0x0000000000000000000000000000000000A10003);

    error WrongChain(uint256 actualChainId);

    function run() external {
        if (block.chainid != MONAD_TESTNET_CHAIN_ID) {
            revert WrongChain(block.chainid);
        }

        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);
        TaskForge taskForge = new TaskForge();
        taskForge.registerAgentFor(
            PLAN_BOT, "PlanBot", "Planner Agent", "ipfs://taskforge/agents/planbot", "https://taskforge.local/planbot"
        );
        taskForge.registerAgentFor(
            BUILD_BOT,
            "BuildBot",
            "Worker Agent",
            "ipfs://taskforge/agents/buildbot",
            "https://taskforge.local/buildbot"
        );
        taskForge.registerAgentFor(
            AUDIT_BOT,
            "AuditBot",
            "Validator Agent",
            "ipfs://taskforge/agents/auditbot",
            "https://taskforge.local/auditbot"
        );
        vm.stopBroadcast();

        console.log("TaskForge deployed to:", address(taskForge));
        console.log("PlanBot:", PLAN_BOT);
        console.log("BuildBot:", BUILD_BOT);
        console.log("AuditBot:", AUDIT_BOT);
    }
}
