// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {TaskForge} from "../contracts/TaskForge.sol";

contract TaskForgeTest is Test {
    TaskForge private taskForge;

    event AgentRegistered(
        uint256 indexed agentId, address indexed wallet, string name, string role, string agentURI, string endpoint
    );
    event TaskCreated(uint256 indexed taskId, address indexed sponsor, uint256 budget, string brief, bytes32 briefHash);
    event WorkSubmitted(
        uint256 indexed taskId, uint256 indexed agentId, string role, bytes32 outputHash, string outputURI
    );
    event TaskAudited(
        uint256 indexed taskId, uint256 indexed auditorAgentId, bool passed, bytes32 auditHash, string auditURI
    );
    event AgentPaid(uint256 indexed taskId, uint256 indexed agentId, address wallet, uint256 amount);
    event TaskSettled(uint256 indexed taskId, uint256 budget);
    event TaskFailed(uint256 indexed taskId, uint256 indexed auditorId, bytes32 outputHash);
    event TaskRefunded(uint256 indexed taskId, address indexed sponsor, uint256 refund);
    event ReputationUpdated(uint256 indexed agentId, uint256 newReputation, uint256 jobsCompleted);

    address private owner = address(0xA11CE);
    address private sponsor = address(0xC11E7);
    address private planBot = address(0xA10001);
    address private buildBot = address(0xA10002);
    address private auditBot = address(0xA10003);
    address private stranger = address(0xBAD);

    uint256 private constant PLAN_ID = 1;
    uint256 private constant BUILD_ID = 2;
    uint256 private constant AUDIT_ID = 3;

    string private constant BRIEF = "Create a 30-second launch pitch for a Monad agent economy app.";
    string private constant PLAN_URI = "ipfs://taskforge/plan";
    string private constant BUILD_URI = "ipfs://taskforge/work";
    string private constant AUDIT_URI = "ipfs://taskforge/audit";

    bytes32 private constant BRIEF_HASH = keccak256(bytes(BRIEF));
    bytes32 private constant PLAN_HASH = keccak256("PlanBot proof receipt");
    bytes32 private constant BUILD_HASH = keccak256("BuildBot proof receipt");
    bytes32 private constant AUDIT_HASH = keccak256("AuditBot validation receipt");

    function setUp() public {
        vm.prank(owner);
        taskForge = new TaskForge();

        vm.startPrank(owner);
        taskForge.registerAgentFor(
            planBot, "PlanBot", "Planner Agent", "ipfs://agents/planbot", "https://agents.local/plan"
        );
        taskForge.registerAgentFor(
            buildBot, "BuildBot", "Worker Agent", "ipfs://agents/buildbot", "https://agents.local/build"
        );
        taskForge.registerAgentFor(
            auditBot, "AuditBot", "Validator Agent", "ipfs://agents/auditbot", "https://agents.local/audit"
        );
        vm.stopPrank();

        vm.deal(sponsor, 10 ether);
    }

    function testVersion() public view {
        assertEq(taskForge.version(), "TaskForge v0.5");
    }

    function testAgentRegistrationStoresIdentity() public view {
        (
            address wallet,
            string memory name,
            string memory role,
            string memory agentURI,
            string memory endpoint,
            uint256 jobsCompleted,
            uint256 reputation,
            uint256 totalEarned,
            bool active
        ) = taskForge.agents(PLAN_ID);

        assertEq(wallet, planBot);
        assertEq(name, "PlanBot");
        assertEq(role, "Planner Agent");
        assertEq(agentURI, "ipfs://agents/planbot");
        assertEq(endpoint, "https://agents.local/plan");
        assertEq(jobsCompleted, 0);
        assertEq(reputation, 0);
        assertEq(totalEarned, 0);
        assertTrue(active);
        assertEq(taskForge.agentIdByWallet(planBot), PLAN_ID);
    }

    function testPublicAgentRegistrationUsesCallerWallet() public {
        address newAgent = address(0xA10004);

        vm.expectEmit(true, true, false, true, address(taskForge));
        emit AgentRegistered(
            4, newAgent, "ShipBot", "Delivery Agent", "ipfs://agents/shipbot", "https://agents.local/ship"
        );

        vm.prank(newAgent);
        uint256 agentId =
            taskForge.registerAgent("ShipBot", "Delivery Agent", "ipfs://agents/shipbot", "https://agents.local/ship");

        TaskForge.Agent memory agent = taskForge.getAgent(agentId);

        assertEq(agent.wallet, newAgent);
        assertEq(agent.name, "ShipBot");
        assertEq(agent.role, "Delivery Agent");
        assertTrue(agent.active);
        assertEq(taskForge.agentIdByWallet(newAgent), agentId);
    }

    function testOwnerCanRegisterDemoAgentsBatch() public {
        vm.prank(owner);
        TaskForge freshTaskForge = new TaskForge();

        vm.prank(owner);
        (uint256 plannerId, uint256 builderId, uint256 auditorId) =
            freshTaskForge.registerDemoAgents(planBot, buildBot, auditBot);

        TaskForge.Agent memory planner = freshTaskForge.getAgent(plannerId);
        TaskForge.Agent memory builder = freshTaskForge.getAgent(builderId);
        TaskForge.Agent memory auditor = freshTaskForge.getAgent(auditorId);

        assertEq(plannerId, PLAN_ID);
        assertEq(builderId, BUILD_ID);
        assertEq(auditorId, AUDIT_ID);
        assertEq(planner.wallet, planBot);
        assertEq(planner.name, "PlanBot");
        assertEq(builder.wallet, buildBot);
        assertEq(builder.name, "BuildBot");
        assertEq(auditor.wallet, auditBot);
        assertEq(auditor.name, "AuditBot");
        assertTrue(planner.active);
        assertTrue(builder.active);
        assertTrue(auditor.active);
    }

    function testCreateTaskStoresFundedEscrowTask() public {
        uint256 taskId = _fundTask(0.03 ether);

        (
            address taskSponsor,
            string memory brief,
            bytes32 briefHash,
            uint256 budget,
            uint256 plannerId,
            uint256 builderId,
            uint256 auditorId,
            TaskForge.Status status,
            bool settled,
            uint256 createdAt
        ) = taskForge.tasks(taskId);

        assertEq(taskSponsor, sponsor);
        assertEq(brief, BRIEF);
        assertEq(briefHash, BRIEF_HASH);
        assertEq(budget, 0.03 ether);
        assertEq(plannerId, PLAN_ID);
        assertEq(builderId, BUILD_ID);
        assertEq(auditorId, AUDIT_ID);
        assertEq(uint256(status), uint256(TaskForge.Status.Created));
        assertFalse(settled);
        assertGt(createdAt, 0);
    }

    function testCreateTaskEmitsTaskCreated() public {
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit TaskCreated(1, sponsor, 0.03 ether, BRIEF, BRIEF_HASH);

        uint256 taskId = _fundTask(0.03 ether);

        assertEq(taskId, 1);
    }

    function testAllowsCorrectAgentWalletToSubmitWork() public {
        uint256 taskId = _fundTask(1 ether);

        vm.prank(planBot);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        (,,,,,,, TaskForge.Status status,,) = taskForge.tasks(taskId);
        TaskForge.WorkReceipt memory receipt = taskForge.getReceipt(taskId, 0);

        assertEq(uint256(status), uint256(TaskForge.Status.Planned));
        assertEq(taskForge.getReceiptCount(taskId), 1);
        assertEq(receipt.taskId, taskId);
        assertEq(receipt.agentId, PLAN_ID);
        assertEq(receipt.role, "planner");
        assertEq(receipt.outputURI, PLAN_URI);
        assertEq(receipt.outputHash, PLAN_HASH);
    }

    function testAllowsAuditorToSettleAndSplitsPayoutAndUpdatesStats() public {
        uint256 taskId = _fundTask(3 ether);

        vm.expectEmit(true, true, false, true, address(taskForge));
        emit WorkSubmitted(taskId, PLAN_ID, "planner", PLAN_HASH, PLAN_URI);

        vm.prank(planBot);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        vm.expectEmit(true, true, false, true, address(taskForge));
        emit WorkSubmitted(taskId, BUILD_ID, "builder", BUILD_HASH, BUILD_URI);

        vm.prank(buildBot);
        taskForge.submitWork(taskId, BUILD_ID, "builder", BUILD_URI, BUILD_HASH);

        uint256 planBefore = planBot.balance;
        uint256 buildBefore = buildBot.balance;
        uint256 auditBefore = auditBot.balance;

        vm.expectEmit(true, true, false, true, address(taskForge));
        emit WorkSubmitted(taskId, AUDIT_ID, "auditor", AUDIT_HASH, AUDIT_URI);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit TaskAudited(taskId, AUDIT_ID, true, AUDIT_HASH, AUDIT_URI);
        vm.expectEmit(true, false, false, true, address(taskForge));
        emit ReputationUpdated(PLAN_ID, 10, 1);
        vm.expectEmit(true, false, false, true, address(taskForge));
        emit ReputationUpdated(BUILD_ID, 10, 1);
        vm.expectEmit(true, false, false, true, address(taskForge));
        emit ReputationUpdated(AUDIT_ID, 10, 1);
        vm.expectEmit(true, false, false, true, address(taskForge));
        emit TaskSettled(taskId, 3 ether);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit AgentPaid(taskId, PLAN_ID, planBot, 0.6 ether);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit AgentPaid(taskId, BUILD_ID, buildBot, 1.8 ether);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit AgentPaid(taskId, AUDIT_ID, auditBot, 0.6 ether);

        vm.prank(auditBot);
        taskForge.auditAndSettle(taskId, true, AUDIT_HASH, AUDIT_URI);

        (,,, uint256 budget,,,, TaskForge.Status status, bool settled,) = taskForge.tasks(taskId);
        TaskForge.WorkReceipt[] memory receipts = taskForge.getReceipts(taskId);

        assertEq(uint256(status), uint256(TaskForge.Status.Settled));
        assertEq(budget, 0);
        assertTrue(settled);
        assertEq(receipts.length, 3);
        assertEq(taskForge.getReceiptCount(taskId), 3);
        assertEq(receipts[0].taskId, taskId);
        assertEq(receipts[0].agentId, PLAN_ID);
        assertEq(receipts[0].role, "planner");
        assertEq(receipts[0].outputURI, PLAN_URI);
        assertEq(receipts[0].outputHash, PLAN_HASH);
        assertEq(receipts[1].agentId, BUILD_ID);
        assertEq(receipts[1].role, "builder");
        assertEq(receipts[2].agentId, AUDIT_ID);
        assertEq(receipts[2].role, "auditor");
        assertEq(taskForge.getReceipt(taskId, 2).outputHash, AUDIT_HASH);

        assertEq(planBot.balance - planBefore, 0.6 ether);
        assertEq(buildBot.balance - buildBefore, 1.8 ether);
        assertEq(auditBot.balance - auditBefore, 0.6 ether);

        _assertPaidAgent(PLAN_ID, 10, 1, 0.6 ether);
        _assertPaidAgent(BUILD_ID, 10, 1, 1.8 ether);
        _assertPaidAgent(AUDIT_ID, 10, 1, 0.6 ether);
    }

    function testSponsorCanRunAgentEconomyMvpFlow() public {
        uint256 taskId = _fundTask(0.03 ether);

        uint256 planBefore = planBot.balance;
        uint256 buildBefore = buildBot.balance;
        uint256 auditBefore = auditBot.balance;

        vm.prank(sponsor);
        taskForge.runAgentEconomy(taskId, PLAN_URI, PLAN_HASH, BUILD_URI, BUILD_HASH, AUDIT_URI, AUDIT_HASH);

        (,,, uint256 budget,,,, TaskForge.Status status, bool settled,) = taskForge.tasks(taskId);
        TaskForge.WorkReceipt[] memory receipts = taskForge.getReceipts(taskId);

        assertEq(uint256(status), uint256(TaskForge.Status.Settled));
        assertEq(budget, 0);
        assertTrue(settled);
        assertEq(receipts.length, 3);
        assertEq(receipts[0].outputHash, PLAN_HASH);
        assertEq(receipts[1].outputHash, BUILD_HASH);
        assertEq(receipts[2].outputHash, AUDIT_HASH);

        assertEq(planBot.balance - planBefore, 0.006 ether);
        assertEq(buildBot.balance - buildBefore, 0.018 ether);
        assertEq(auditBot.balance - auditBefore, 0.006 ether);

        _assertPaidAgent(PLAN_ID, 10, 1, 0.006 ether);
        _assertPaidAgent(BUILD_ID, 10, 1, 0.018 ether);
        _assertPaidAgent(AUDIT_ID, 10, 1, 0.006 ether);
    }

    function testSponsorCanRunStepwiseAgentEconomyFlow() public {
        uint256 taskId = _fundTask(0.03 ether);

        uint256 planBefore = planBot.balance;
        uint256 buildBefore = buildBot.balance;
        uint256 auditBefore = auditBot.balance;

        vm.prank(sponsor);
        taskForge.submitPlannerReceipt(taskId, PLAN_URI, PLAN_HASH);

        (,,,,,,, TaskForge.Status plannedStatus,,) = taskForge.tasks(taskId);
        assertEq(uint256(plannedStatus), uint256(TaskForge.Status.Planned));
        assertEq(taskForge.getReceiptCount(taskId), 1);
        assertEq(taskForge.getReceipt(taskId, 0).outputHash, PLAN_HASH);

        vm.prank(sponsor);
        taskForge.submitBuilderReceipt(taskId, BUILD_URI, BUILD_HASH);

        (,,,,,,, TaskForge.Status builtStatus,,) = taskForge.tasks(taskId);
        assertEq(uint256(builtStatus), uint256(TaskForge.Status.Built));
        assertEq(taskForge.getReceiptCount(taskId), 2);
        assertEq(taskForge.getReceipt(taskId, 1).outputHash, BUILD_HASH);

        vm.prank(sponsor);
        taskForge.auditAndSettleBySponsor(taskId, true, AUDIT_HASH, AUDIT_URI);

        (,,, uint256 budget,,,, TaskForge.Status settledStatus, bool settled,) = taskForge.tasks(taskId);
        TaskForge.WorkReceipt[] memory receipts = taskForge.getReceipts(taskId);

        assertEq(uint256(settledStatus), uint256(TaskForge.Status.Settled));
        assertEq(budget, 0);
        assertTrue(settled);
        assertEq(receipts.length, 3);
        assertEq(receipts[2].outputHash, AUDIT_HASH);

        assertEq(planBot.balance - planBefore, 0.006 ether);
        assertEq(buildBot.balance - buildBefore, 0.018 ether);
        assertEq(auditBot.balance - auditBefore, 0.006 ether);

        _assertPaidAgent(PLAN_ID, 10, 1, 0.006 ether);
        _assertPaidAgent(BUILD_ID, 10, 1, 0.018 ether);
        _assertPaidAgent(AUDIT_ID, 10, 1, 0.006 ether);
    }

    function testRejectedAuditCanBeRefundedToSponsor() public {
        uint256 taskId = _fundTask(1 ether);

        vm.prank(planBot);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        vm.prank(buildBot);
        taskForge.submitWork(taskId, BUILD_ID, "builder", BUILD_URI, BUILD_HASH);

        uint256 sponsorBefore = sponsor.balance;

        vm.expectEmit(true, true, false, true, address(taskForge));
        emit WorkSubmitted(taskId, AUDIT_ID, "auditor", AUDIT_HASH, AUDIT_URI);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit TaskAudited(taskId, AUDIT_ID, false, AUDIT_HASH, AUDIT_URI);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit TaskFailed(taskId, AUDIT_ID, AUDIT_HASH);
        vm.expectEmit(true, true, false, true, address(taskForge));
        emit TaskRefunded(taskId, sponsor, 1 ether);

        vm.prank(auditBot);
        taskForge.auditAndSettle(taskId, false, AUDIT_HASH, AUDIT_URI);

        (,,, uint256 budget,,,, TaskForge.Status status, bool settled,) = taskForge.tasks(taskId);
        TaskForge.WorkReceipt[] memory receipts = taskForge.getReceipts(taskId);

        assertEq(uint256(status), uint256(TaskForge.Status.Failed));
        assertEq(budget, 0);
        assertTrue(settled);
        assertEq(receipts.length, 3);
        assertEq(sponsor.balance - sponsorBefore, 1 ether);

        _assertPaidAgent(PLAN_ID, 0, 0, 0);
        _assertPaidAgent(BUILD_ID, 0, 0, 0);
        _assertPaidAgent(AUDIT_ID, 0, 0, 0);
    }

    function testRejectsWrongWalletTryingToSubmitWork() public {
        uint256 taskId = _fundTask(1 ether);

        vm.prank(stranger);
        vm.expectRevert(TaskForge.NotAssignedAgent.selector);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        vm.prank(planBot);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        vm.prank(planBot);
        vm.expectRevert(TaskForge.NotAssignedAgent.selector);
        taskForge.submitWork(taskId, BUILD_ID, "builder", BUILD_URI, BUILD_HASH);
    }

    function testRejectsNonAuditorSettlement() public {
        uint256 taskId = _fundTask(1 ether);

        vm.prank(planBot);
        taskForge.submitWork(taskId, PLAN_ID, "planner", PLAN_URI, PLAN_HASH);

        vm.prank(buildBot);
        taskForge.submitWork(taskId, BUILD_ID, "builder", BUILD_URI, BUILD_HASH);

        vm.prank(buildBot);
        vm.expectRevert(TaskForge.NotAssignedAgent.selector);
        taskForge.auditAndSettle(taskId, true, AUDIT_HASH, AUDIT_URI);
    }

    function testCreateTaskRequiresMatchingBriefHash() public {
        vm.prank(sponsor);
        vm.expectRevert(TaskForge.InvalidBrief.selector);
        taskForge.createTask{value: 1 ether}(BRIEF, keccak256("wrong"), PLAN_ID, BUILD_ID, AUDIT_ID);
    }

    function testSubmitWorkRejectsUnknownRole() public {
        uint256 taskId = _fundTask(1 ether);

        vm.prank(planBot);
        vm.expectRevert(TaskForge.InvalidRole.selector);
        taskForge.submitWork(taskId, PLAN_ID, "auditor", PLAN_URI, PLAN_HASH);
    }

    function testTaskRequiresBudget() public {
        vm.prank(sponsor);
        vm.expectRevert(TaskForge.InvalidBudget.selector);
        taskForge.createTask(BRIEF, BRIEF_HASH, PLAN_ID, BUILD_ID, AUDIT_ID);
    }

    function _fundTask(uint256 budget) private returns (uint256 taskId) {
        vm.prank(sponsor);
        taskId = taskForge.createTask{value: budget}(BRIEF, BRIEF_HASH, PLAN_ID, BUILD_ID, AUDIT_ID);
    }

    function _assertPaidAgent(uint256 agentId, uint256 reputation, uint256 jobsCompleted, uint256 totalEarned)
        private
        view
    {
        (,,,,, uint256 actualJobsCompleted, uint256 actualReputation, uint256 actualTotalEarned,) =
            taskForge.agents(agentId);

        assertEq(actualReputation, reputation);
        assertEq(actualJobsCompleted, jobsCompleted);
        assertEq(actualTotalEarned, totalEarned);
    }
}
