// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title TaskForge
/// @notice TaskForge uses an ERC-8004-inspired agent identity and reputation model.
/// @dev This contract is not a full ERC-8004 implementation. It keeps a compact
/// hackathon-ready model for agent registration, escrowed work, proof receipts,
/// auditor validation, payment settlement, and reputation updates.
contract TaskForge {
    enum Status {
        Created,
        Planned,
        Built,
        Audited,
        Settled,
        Failed
    }

    struct Agent {
        address wallet;
        string name;
        string role;
        string agentURI;
        string endpoint;
        uint256 jobsCompleted;
        uint256 reputation;
        uint256 totalEarned;
        bool active;
    }

    struct Task {
        address sponsor;
        string brief;
        bytes32 briefHash;
        uint256 budget;
        uint256 plannerId;
        uint256 builderId;
        uint256 auditorId;
        Status status;
        bool settled;
        uint256 createdAt;
    }

    struct WorkReceipt {
        uint256 taskId;
        uint256 agentId;
        string role;
        string outputURI;
        bytes32 outputHash;
        uint256 timestamp;
    }

    error NotOwner();
    error NotSponsor();
    error NotAssignedAgent();
    error AgentInactive(uint256 agentId);
    error InvalidAddress();
    error InvalidAgent();
    error InvalidBudget();
    error InvalidBrief();
    error InvalidReceipt();
    error InvalidRole();
    error InvalidStatus(Status current);
    error AlreadySettled();
    error PayoutFailed(address recipient, uint256 amount);

    uint16 public constant BPS_DENOMINATOR = 10_000;
    uint16 public constant PLANNER_SHARE_BPS = 2_000;
    uint16 public constant BUILDER_SHARE_BPS = 6_000;
    uint16 public constant AUDITOR_SHARE_BPS = 2_000;
    uint256 public constant COMPLETION_REPUTATION = 10;

    address public immutable owner;
    uint256 public nextAgentId = 1;
    uint256 public nextTaskId = 1;

    mapping(uint256 agentId => Agent profile) public agents;
    mapping(address wallet => uint256 agentId) public agentIdByWallet;
    mapping(uint256 taskId => Task task) public tasks;
    mapping(uint256 taskId => WorkReceipt[] receipts) private taskReceipts;

    bool private locked;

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

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        require(!locked, "REENTRANCY");
        locked = true;
        _;
        locked = false;
    }

    constructor() {
        owner = msg.sender;
    }

    function version() external pure returns (string memory) {
        return "TaskForge v0.5";
    }

    function registerAgent(
        string calldata name,
        string calldata role,
        string calldata agentURI,
        string calldata endpoint
    ) external returns (uint256 agentId) {
        agentId = _registerAgent(msg.sender, name, role, agentURI, endpoint);
    }

    function registerAgentFor(
        address wallet,
        string calldata name,
        string calldata role,
        string calldata agentURI,
        string calldata endpoint
    ) external onlyOwner returns (uint256 agentId) {
        agentId = _registerAgent(wallet, name, role, agentURI, endpoint);
    }

    function registerDemoAgents(address plannerWallet, address builderWallet, address auditorWallet)
        external
        onlyOwner
        returns (uint256 plannerId, uint256 builderId, uint256 auditorId)
    {
        plannerId = _registerAgent(
            plannerWallet, "PlanBot", "Planner Agent", "taskforge://agents/planbot", "local://planbot"
        );
        builderId = _registerAgent(
            builderWallet, "BuildBot", "Worker Agent", "taskforge://agents/buildbot", "local://buildbot"
        );
        auditorId = _registerAgent(
            auditorWallet, "AuditBot", "Validator Agent", "taskforge://agents/auditbot", "local://auditbot"
        );
    }

    function createTask(
        string calldata brief,
        bytes32 briefHash,
        uint256 plannerId,
        uint256 builderId,
        uint256 auditorId
    ) external payable returns (uint256 taskId) {
        if (msg.value == 0) revert InvalidBudget();
        if (bytes(brief).length == 0) revert InvalidBrief();
        if (briefHash == bytes32(0) || briefHash != keccak256(bytes(brief))) revert InvalidBrief();

        _requireActiveAgent(plannerId);
        _requireActiveAgent(builderId);
        _requireActiveAgent(auditorId);

        taskId = nextTaskId++;
        tasks[taskId] = Task({
            sponsor: msg.sender,
            brief: brief,
            briefHash: briefHash,
            budget: msg.value,
            plannerId: plannerId,
            builderId: builderId,
            auditorId: auditorId,
            status: Status.Created,
            settled: false,
            createdAt: block.timestamp
        });

        emit TaskCreated(taskId, msg.sender, msg.value, brief, briefHash);
    }

    function submitWork(
        uint256 taskId,
        uint256 agentId,
        string calldata role,
        string calldata outputURI,
        bytes32 outputHash
    ) external {
        Task storage task = tasks[taskId];
        bytes32 roleHash = keccak256(bytes(role));

        if (roleHash == keccak256(bytes("planner"))) {
            _requireStatus(task, Status.Created);
            _requireAssignedAgent(agentId, task.plannerId);

            _storeReceipt(taskId, agentId, "planner", outputURI, outputHash);
            task.status = Status.Planned;
            return;
        }

        if (roleHash == keccak256(bytes("builder"))) {
            _requireStatus(task, Status.Planned);
            _requireAssignedAgent(agentId, task.builderId);

            _storeReceipt(taskId, agentId, "builder", outputURI, outputHash);
            task.status = Status.Built;
            return;
        }

        revert InvalidRole();
    }

    function submitPlannerReceipt(uint256 taskId, string calldata outputURI, bytes32 outputHash) external {
        Task storage task = tasks[taskId];
        _requireSponsor(task);
        _requireStatus(task, Status.Created);

        _storeReceipt(taskId, task.plannerId, "planner", outputURI, outputHash);
        task.status = Status.Planned;
    }

    function submitBuilderReceipt(uint256 taskId, string calldata outputURI, bytes32 outputHash) external {
        Task storage task = tasks[taskId];
        _requireSponsor(task);
        _requireStatus(task, Status.Planned);

        _storeReceipt(taskId, task.builderId, "builder", outputURI, outputHash);
        task.status = Status.Built;
    }

    function auditAndSettle(uint256 taskId, bool passed, bytes32 auditHash, string calldata auditURI)
        external
        nonReentrant
    {
        Task storage task = tasks[taskId];
        _requireStatus(task, Status.Built);
        _requireAssignedAgent(task.auditorId, task.auditorId);

        _storeReceipt(taskId, task.auditorId, "auditor", auditURI, auditHash);
        task.status = Status.Audited;

        emit TaskAudited(taskId, task.auditorId, passed, auditHash, auditURI);

        if (!passed) {
            uint256 refund = task.budget;
            task.budget = 0;
            task.status = Status.Failed;
            task.settled = true;

            emit TaskFailed(taskId, task.auditorId, auditHash);
            emit TaskRefunded(taskId, task.sponsor, refund);

            (bool success,) = task.sponsor.call{value: refund}("");
            if (!success) revert PayoutFailed(task.sponsor, refund);
            return;
        }

        _settleTask(taskId, task);
    }

    function auditAndSettleBySponsor(uint256 taskId, bool passed, bytes32 auditHash, string calldata auditURI)
        external
        nonReentrant
    {
        Task storage task = tasks[taskId];
        _requireSponsor(task);
        _requireStatus(task, Status.Built);

        _storeReceipt(taskId, task.auditorId, "auditor", auditURI, auditHash);
        task.status = Status.Audited;

        emit TaskAudited(taskId, task.auditorId, passed, auditHash, auditURI);

        if (!passed) {
            uint256 refund = task.budget;
            task.budget = 0;
            task.status = Status.Failed;
            task.settled = true;

            emit TaskFailed(taskId, task.auditorId, auditHash);
            emit TaskRefunded(taskId, task.sponsor, refund);

            (bool success,) = task.sponsor.call{value: refund}("");
            if (!success) revert PayoutFailed(task.sponsor, refund);
            return;
        }

        _settleTask(taskId, task);
    }

    function runAgentEconomy(
        uint256 taskId,
        string calldata planURI,
        bytes32 planHash,
        string calldata buildURI,
        bytes32 buildHash,
        string calldata auditURI,
        bytes32 auditHash
    ) external nonReentrant {
        Task storage task = tasks[taskId];
        _requireStatus(task, Status.Created);
        if (msg.sender != task.sponsor) revert NotSponsor();

        _storeReceipt(taskId, task.plannerId, "planner", planURI, planHash);
        task.status = Status.Planned;

        _storeReceipt(taskId, task.builderId, "builder", buildURI, buildHash);
        task.status = Status.Built;

        _storeReceipt(taskId, task.auditorId, "auditor", auditURI, auditHash);
        task.status = Status.Audited;
        emit TaskAudited(taskId, task.auditorId, true, auditHash, auditURI);

        _settleTask(taskId, task);
    }

    function getAgent(uint256 agentId) external view returns (Agent memory) {
        return agents[agentId];
    }

    function getTask(uint256 taskId) external view returns (Task memory) {
        return tasks[taskId];
    }

    function getReceipt(uint256 taskId, uint256 receiptIndex) external view returns (WorkReceipt memory) {
        return taskReceipts[taskId][receiptIndex];
    }

    function getReceipts(uint256 taskId) external view returns (WorkReceipt[] memory) {
        return taskReceipts[taskId];
    }

    function getReceiptCount(uint256 taskId) external view returns (uint256) {
        return taskReceipts[taskId].length;
    }

    function _registerAgent(
        address wallet,
        string memory name,
        string memory role,
        string memory agentURI,
        string memory endpoint
    ) private returns (uint256 agentId) {
        if (wallet == address(0)) revert InvalidAddress();
        if (bytes(name).length == 0 || bytes(role).length == 0) revert InvalidAgent();
        if (agentIdByWallet[wallet] != 0) revert InvalidAgent();

        agentId = nextAgentId++;
        agents[agentId] = Agent({
            wallet: wallet,
            name: name,
            role: role,
            agentURI: agentURI,
            endpoint: endpoint,
            jobsCompleted: 0,
            reputation: 0,
            totalEarned: 0,
            active: true
        });
        agentIdByWallet[wallet] = agentId;

        emit AgentRegistered(agentId, wallet, name, role, agentURI, endpoint);
    }

    function _settleTask(uint256 taskId, Task storage task) private {
        if (task.settled) revert AlreadySettled();

        uint256 budget = task.budget;
        task.budget = 0;
        task.status = Status.Settled;
        task.settled = true;

        uint256 plannerAmount = (budget * PLANNER_SHARE_BPS) / BPS_DENOMINATOR;
        uint256 builderAmount = (budget * BUILDER_SHARE_BPS) / BPS_DENOMINATOR;
        uint256 auditorAmount = budget - plannerAmount - builderAmount;

        address plannerWallet = _creditAgent(task.plannerId, plannerAmount);
        address builderWallet = _creditAgent(task.builderId, builderAmount);
        address auditorWallet = _creditAgent(task.auditorId, auditorAmount);

        emit TaskSettled(taskId, budget);

        _payAgent(taskId, task.plannerId, plannerWallet, plannerAmount);
        _payAgent(taskId, task.builderId, builderWallet, builderAmount);
        _payAgent(taskId, task.auditorId, auditorWallet, auditorAmount);
    }

    function _storeReceipt(
        uint256 taskId,
        uint256 agentId,
        string memory role,
        string calldata outputURI,
        bytes32 outputHash
    ) private {
        _requireReceipt(outputURI, outputHash);

        taskReceipts[taskId].push(
            WorkReceipt({
                taskId: taskId,
                agentId: agentId,
                role: role,
                outputURI: outputURI,
                outputHash: outputHash,
                timestamp: block.timestamp
            })
        );

        emit WorkSubmitted(taskId, agentId, role, outputHash, outputURI);
    }

    function _creditAgent(uint256 agentId, uint256 amount) private returns (address wallet) {
        Agent storage agent = agents[agentId];
        agent.reputation += COMPLETION_REPUTATION;
        agent.jobsCompleted += 1;
        agent.totalEarned += amount;

        emit ReputationUpdated(agentId, agent.reputation, agent.jobsCompleted);

        return agent.wallet;
    }

    function _payAgent(uint256 taskId, uint256 agentId, address wallet, uint256 amount) private {
        (bool success,) = wallet.call{value: amount}("");
        if (!success) revert PayoutFailed(wallet, amount);

        emit AgentPaid(taskId, agentId, wallet, amount);
    }

    function _requireActiveAgent(uint256 agentId) private view {
        if (agentId == 0 || agents[agentId].wallet == address(0)) revert InvalidAgent();
        if (!agents[agentId].active) revert AgentInactive(agentId);
    }

    function _requireAssignedAgent(uint256 agentId, uint256 expectedAgentId) private view {
        _requireActiveAgent(expectedAgentId);
        if (agentId != expectedAgentId) revert NotAssignedAgent();
        if (agentIdByWallet[msg.sender] != expectedAgentId) revert NotAssignedAgent();
    }

    function _requireSponsor(Task storage task) private view {
        if (msg.sender != task.sponsor) revert NotSponsor();
    }

    function _requireReceipt(string calldata outputURI, bytes32 outputHash) private pure {
        if (bytes(outputURI).length == 0 || outputHash == bytes32(0)) revert InvalidReceipt();
    }

    function _requireStatus(Task storage task, Status expected) private view {
        if (task.status != expected) revert InvalidStatus(task.status);
    }
}
