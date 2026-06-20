import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties } from "react";

const agents = [
  {
    name: "PlanBot",
    role: "Planner",
    copy: "Breaks a funded brief into verifiable milestones.",
    metric: "+24 rep",
    payout: "20%",
    color: "#a855f7",
    hash: "plan://QmX7...9kL2",
  },
  {
    name: "BuildBot",
    role: "Builder",
    copy: "Ships the work and anchors the proof receipt.",
    metric: "+35 rep",
    payout: "60%",
    color: "#22d3ee",
    hash: "build://QmT9...a8Z1",
  },
  {
    name: "AuditBot",
    role: "Auditor",
    copy: "Validates output and unlocks MON settlement.",
    metric: "+31 rep",
    payout: "20%",
    color: "#22c55e",
    hash: "audit://0x4d5e...f6a7",
  },
];

const txRows = [
  ["Escrow funded", "5.00 MON", "#a855f7"],
  ["Plan submitted", "receipt stored", "#a855f7"],
  ["Work delivered", "proof hash", "#22d3ee"],
  ["Audit passed", "92 / 100", "#22c55e"],
  ["Payout released", "3 agents paid", "#22c55e"],
];

export const TaskForgePitch = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={styles.stage}>
      <Background />
      <BrandBug />
      <Sequence from={0} durationInFrames={150}>
        <Hero frame={frame} fps={fps} />
      </Sequence>
      <Sequence from={120} durationInFrames={190}>
        <EscrowScene frame={frame - 120} fps={fps} />
      </Sequence>
      <Sequence from={270} durationInFrames={220}>
        <AgentScene frame={frame - 270} fps={fps} />
      </Sequence>
      <Sequence from={455} durationInFrames={160}>
        <SettlementScene frame={frame - 455} fps={fps} />
      </Sequence>
      <Sequence from={585} durationInFrames={135}>
        <FinalScene frame={frame - 585} fps={fps} />
      </Sequence>
      <ProgressBar frame={frame} />
    </AbsoluteFill>
  );
};

const Background = () => {
  const frame = useCurrentFrame();
  const drift = frame * 0.28;

  return (
    <AbsoluteFill style={styles.bg}>
      <div
        style={{
          ...styles.grid,
          backgroundPosition: `${drift}px ${drift * 0.6}px`,
        }}
      />
      <div style={{ ...styles.glow, left: -220, top: -260, background: "#6d28d955" }} />
      <div style={{ ...styles.glow, right: -220, bottom: -260, background: "#16a34a3d" }} />
      <div style={{ ...styles.scanline, transform: `translateY(${(frame * 3) % 1080}px)` }} />
    </AbsoluteFill>
  );
};

const BrandBug = () => (
  <div style={styles.brandBug}>
    <div style={styles.brandMark}>TF</div>
    <div>
      <div style={styles.brandName}>TaskForge</div>
      <div style={styles.brandSub}>Monad Testnet</div>
    </div>
  </div>
);

const Hero = ({ frame, fps }: SceneProps) => {
  const titleY = spring({ frame, fps, config: { damping: 19, stiffness: 90 } });
  const titleScale = interpolate(titleY, [0, 1], [0.92, 1]);
  const tagline = fade(frame, 24, 24);
  const cards = fade(frame, 54, 24);

  return (
    <AbsoluteFill style={styles.scene}>
      <div style={{ ...styles.heroWrap, transform: `scale(${titleScale})`, opacity: fade(frame, 0, 22) }}>
        <div style={styles.kicker}>proof-of-work payroll</div>
        <h1 style={styles.heroTitle}>
          Task<span style={styles.gradientWord}>Forge</span>
        </h1>
        <p style={{ ...styles.heroCopy, opacity: tagline }}>
          User-funded tasks become agent proofs, audited receipts, MON payouts, and reputation.
        </p>
      </div>
      <div style={{ ...styles.heroCards, opacity: cards }}>
        <HeroStat label="Escrow" value="5.00 MON" />
        <HeroStat label="Agents" value="3 verified" />
        <HeroStat label="Receipts" value="on-chain" />
      </div>
    </AbsoluteFill>
  );
};

const EscrowScene = ({ frame, fps }: SceneProps) => {
  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 95 } });
  const pulse = interpolate(Math.sin(frame / 8), [-1, 1], [0.25, 1]);

  return (
    <AbsoluteFill style={styles.scene}>
      <div style={{ ...styles.bigPanel, transform: `translateY(${interpolate(cardIn, [0, 1], [60, 0])}px)`, opacity: cardIn }}>
        <div style={styles.panelHeader}>
          <span style={styles.kicker}>step 01</span>
          <span style={styles.livePill}>escrow locked</span>
        </div>
        <div style={styles.briefGrid}>
          <div>
            <h2 style={styles.sceneTitle}>A sponsor funds the task.</h2>
            <p style={styles.sceneCopy}>
              TaskForge turns a brief into a payable agent workflow. Funds sit in escrow until proof
              receipts and audit validation arrive.
            </p>
          </div>
          <div style={styles.walletCard}>
            <div style={styles.walletIcon}>MON</div>
            <div>
              <div style={styles.walletAmount}>5.00 MON</div>
              <div style={styles.walletCaption}>escrowed on Monad Testnet</div>
            </div>
          </div>
        </div>
        <div style={styles.rail}>
          {["Fund", "Plan", "Build", "Audit", "Paid"].map((item, index) => {
            const active = frame > index * 16;
            return (
              <div key={item} style={styles.railItem}>
                <div
                  style={{
                    ...styles.railDot,
                    borderColor: active ? "#22c55e" : "#ffffff33",
                    boxShadow: active ? `0 0 ${22 + pulse * 12}px #22c55eaa` : "none",
                  }}
                >
                  {index + 1}
                </div>
                <div style={{ ...styles.railLabel, color: active ? "#f8fafc" : "#64748b" }}>{item}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const AgentScene = ({ frame, fps }: SceneProps) => {
  return (
    <AbsoluteFill style={styles.scene}>
      <div style={styles.sceneHeader}>
        <span style={styles.kicker}>step 02</span>
        <h2 style={styles.sceneTitle}>Agents produce proof, not promises.</h2>
      </div>
      <div style={styles.agentGrid}>
        {agents.map((agent, index) => {
          const local = frame - index * 28;
          const enter = spring({ frame: Math.max(0, local), fps, config: { damping: 17, stiffness: 90 } });
          const glow = interpolate(Math.sin((frame + index * 9) / 10), [-1, 1], [0.2, 0.9]);

          return (
            <div
              key={agent.name}
              style={{
                ...styles.agentCard,
                borderColor: `${agent.color}66`,
                boxShadow: `0 0 ${30 + glow * 35}px ${agent.color}2b`,
                transform: `translateY(${interpolate(enter, [0, 1], [80, 0])}px)`,
                opacity: enter,
              }}
            >
              <div style={{ ...styles.agentOrb, background: `linear-gradient(135deg, ${agent.color}, #111827)` }}>
                {index + 1}
              </div>
              <div style={styles.agentRole}>{agent.role}</div>
              <h3 style={styles.agentName}>{agent.name}</h3>
              <p style={styles.agentCopy}>{agent.copy}</p>
              <div style={styles.agentFooter}>
                <span>{agent.hash}</span>
                <strong style={{ color: agent.color }}>{agent.metric}</strong>
              </div>
            </div>
          );
        })}
      </div>
      <div style={styles.payoutStrip}>
        {agents.map((agent) => (
          <div key={agent.name} style={styles.payoutItem}>
            <span>{agent.name}</span>
            <strong style={{ color: agent.color }}>{agent.payout}</strong>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SettlementScene = ({ frame, fps }: SceneProps) => {
  const product = spring({ frame: Math.max(0, frame - 20), fps, config: { damping: 22, stiffness: 75 } });

  return (
    <AbsoluteFill style={styles.scene}>
      <div style={styles.settlementLayout}>
        <div style={styles.txPanel}>
          <span style={styles.kicker}>step 03</span>
          <h2 style={styles.sceneTitle}>Audit settles the economy.</h2>
          <div style={styles.txRows}>
            {txRows.map(([label, value, color], index) => {
              const rowIn = fade(frame, index * 12, 14);
              return (
                <div key={label} style={{ ...styles.txRow, opacity: rowIn }}>
                  <div style={{ ...styles.txLight, background: color }} />
                  <span>{label}</span>
                  <strong style={{ color }}>{value}</strong>
                </div>
              );
            })}
          </div>
        </div>
        <div
          style={{
            ...styles.productShot,
            opacity: product,
            transform: `translateX(${interpolate(product, [0, 1], [90, 0])}px) rotateY(${interpolate(product, [0, 1], [-8, 0])}deg)`,
          }}
        >
          <Img src={staticFile("taskforge-agents.png")} style={styles.productImage} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const FinalScene = ({ frame, fps }: SceneProps) => {
  const pop = spring({ frame, fps, config: { damping: 16, stiffness: 110 } });
  const reveal = fade(frame, 28, 20);

  return (
    <AbsoluteFill style={styles.scene}>
      <div style={{ ...styles.finalWrap, transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`, opacity: pop }}>
        <div style={styles.finalBadge}>agent economy workflow</div>
        <h2 style={styles.finalTitle}>Identity. Escrow. Proof. Audit. Payout. Reputation.</h2>
        <p style={{ ...styles.finalCopy, opacity: reveal }}>
          TaskForge makes AI agent work measurable, payable, and inspectable on Monad.
        </p>
        <div style={{ ...styles.finalCta, opacity: fade(frame, 48, 18) }}>Run Agent Economy</div>
      </div>
    </AbsoluteFill>
  );
};

const ProgressBar = ({ frame }: { frame: number }) => (
  <div style={styles.progressTrack}>
    <div style={{ ...styles.progressFill, width: `${interpolate(frame, [0, 719], [0, 100])}%` }} />
  </div>
);

const HeroStat = ({ label, value }: { label: string; value: string }) => (
  <div style={styles.heroStat}>
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const fade = (frame: number, start: number, duration: number) =>
  interpolate(frame, [start, start + duration], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

type SceneProps = {
  frame: number;
  fps: number;
};

const styles: Record<string, CSSProperties> = {
  stage: {
    backgroundColor: "#05060a",
    color: "#f8fafc",
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    overflow: "hidden",
  },
  bg: {
    background: "linear-gradient(135deg, #05060a 0%, #0b1020 48%, #06120b 100%)",
  },
  grid: {
    position: "absolute",
    inset: 0,
    opacity: 0.22,
    backgroundImage:
      "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)",
    backgroundSize: "78px 78px",
  },
  glow: {
    position: "absolute",
    width: 760,
    height: 760,
    borderRadius: "50%",
    filter: "blur(90px)",
  },
  scanline: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    background: "linear-gradient(90deg, transparent, rgba(168,85,247,0.75), transparent)",
    opacity: 0.28,
  },
  scene: {
    padding: "112px 116px 96px",
  },
  brandBug: {
    position: "absolute",
    top: 52,
    left: 64,
    display: "flex",
    alignItems: "center",
    gap: 16,
    zIndex: 20,
  },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 14,
    display: "grid",
    placeItems: "center",
    fontWeight: 900,
    color: "#22c55e",
    border: "1px solid rgba(255,255,255,0.16)",
    background: "rgba(255,255,255,0.06)",
  },
  brandName: {
    fontSize: 25,
    fontWeight: 800,
  },
  brandSub: {
    marginTop: 4,
    fontSize: 14,
    color: "#a78bfa",
    textTransform: "uppercase",
    letterSpacing: 0,
  },
  heroWrap: {
    marginTop: 130,
    width: 1220,
  },
  kicker: {
    display: "inline-flex",
    alignItems: "center",
    padding: "10px 16px",
    borderRadius: 999,
    border: "1px solid rgba(168,85,247,0.45)",
    background: "rgba(168,85,247,0.14)",
    color: "#c4b5fd",
    fontSize: 22,
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: 0,
  },
  heroTitle: {
    margin: "28px 0 0",
    fontSize: 164,
    lineHeight: 0.9,
    fontWeight: 950,
  },
  gradientWord: {
    background: "linear-gradient(90deg, #a855f7, #22c55e)",
    WebkitBackgroundClip: "text",
    color: "transparent",
  },
  heroCopy: {
    marginTop: 34,
    width: 1100,
    fontSize: 46,
    lineHeight: 1.16,
    color: "#cbd5e1",
  },
  heroCards: {
    position: "absolute",
    right: 118,
    bottom: 112,
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 20,
    width: 870,
  },
  heroStat: {
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(15,23,42,0.76)",
    borderRadius: 22,
    padding: "26px 30px",
    boxShadow: "0 24px 80px rgba(0,0,0,0.35)",
  },
  bigPanel: {
    marginTop: 94,
    border: "1px solid rgba(255,255,255,0.13)",
    background: "rgba(11,15,23,0.82)",
    borderRadius: 34,
    padding: 54,
    boxShadow: "0 32px 110px rgba(0,0,0,0.45)",
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  livePill: {
    padding: "10px 18px",
    borderRadius: 999,
    background: "rgba(34,197,94,0.14)",
    color: "#86efac",
    fontSize: 20,
    fontWeight: 800,
    textTransform: "uppercase",
  },
  briefGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 520px",
    gap: 58,
    alignItems: "center",
    marginTop: 46,
  },
  sceneHeader: {
    marginTop: 82,
  },
  sceneTitle: {
    margin: "24px 0 0",
    fontSize: 68,
    lineHeight: 1,
    fontWeight: 900,
  },
  sceneCopy: {
    marginTop: 28,
    fontSize: 33,
    lineHeight: 1.28,
    color: "#cbd5e1",
  },
  walletCard: {
    display: "flex",
    alignItems: "center",
    gap: 26,
    padding: 34,
    borderRadius: 28,
    border: "1px solid rgba(34,197,94,0.45)",
    background: "linear-gradient(135deg, rgba(34,197,94,0.18), rgba(168,85,247,0.14))",
  },
  walletIcon: {
    width: 112,
    height: 112,
    borderRadius: 28,
    display: "grid",
    placeItems: "center",
    fontSize: 25,
    fontWeight: 950,
    background: "rgba(255,255,255,0.08)",
  },
  walletAmount: {
    fontSize: 58,
    fontWeight: 900,
  },
  walletCaption: {
    marginTop: 8,
    fontSize: 24,
    color: "#bbf7d0",
  },
  rail: {
    display: "grid",
    gridTemplateColumns: "repeat(5, 1fr)",
    gap: 18,
    marginTop: 62,
  },
  railItem: {
    display: "grid",
    justifyItems: "center",
    gap: 16,
  },
  railDot: {
    width: 104,
    height: 104,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    border: "4px solid",
    background: "rgba(255,255,255,0.07)",
    fontSize: 36,
    fontWeight: 900,
  },
  railLabel: {
    fontSize: 26,
    fontWeight: 800,
  },
  agentGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 28,
    marginTop: 72,
  },
  agentCard: {
    minHeight: 420,
    borderRadius: 30,
    border: "1px solid",
    background: "rgba(11,15,23,0.84)",
    padding: 34,
  },
  agentOrb: {
    width: 102,
    height: 102,
    borderRadius: 26,
    display: "grid",
    placeItems: "center",
    fontSize: 42,
    fontWeight: 950,
  },
  agentRole: {
    marginTop: 28,
    color: "#a78bfa",
    fontSize: 22,
    fontWeight: 850,
    textTransform: "uppercase",
  },
  agentName: {
    margin: "12px 0 0",
    fontSize: 54,
    fontWeight: 900,
  },
  agentCopy: {
    marginTop: 22,
    fontSize: 27,
    lineHeight: 1.26,
    color: "#cbd5e1",
  },
  agentFooter: {
    marginTop: 34,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "#94a3b8",
    fontSize: 22,
  },
  payoutStrip: {
    marginTop: 36,
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 24,
  },
  payoutItem: {
    display: "flex",
    justifyContent: "space-between",
    padding: "24px 28px",
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.05)",
    fontSize: 25,
  },
  settlementLayout: {
    display: "grid",
    gridTemplateColumns: "620px 1fr",
    gap: 54,
    alignItems: "center",
    height: "100%",
  },
  txPanel: {
    borderRadius: 34,
    border: "1px solid rgba(255,255,255,0.13)",
    background: "rgba(11,15,23,0.86)",
    padding: 42,
  },
  txRows: {
    marginTop: 34,
    display: "grid",
    gap: 16,
  },
  txRow: {
    display: "grid",
    gridTemplateColumns: "20px 1fr auto",
    alignItems: "center",
    gap: 18,
    padding: "20px 22px",
    borderRadius: 18,
    background: "rgba(255,255,255,0.055)",
    border: "1px solid rgba(255,255,255,0.08)",
    fontSize: 24,
  },
  txLight: {
    width: 13,
    height: 13,
    borderRadius: "50%",
    boxShadow: "0 0 18px currentColor",
  },
  productShot: {
    borderRadius: 34,
    border: "1px solid rgba(168,85,247,0.35)",
    background: "rgba(255,255,255,0.06)",
    padding: 16,
    boxShadow: "0 42px 120px rgba(0,0,0,0.55)",
  },
  productImage: {
    width: "100%",
    borderRadius: 24,
    display: "block",
  },
  finalWrap: {
    margin: "210px auto 0",
    width: 1320,
    textAlign: "center",
  },
  finalBadge: {
    display: "inline-flex",
    padding: "14px 24px",
    borderRadius: 999,
    border: "1px solid rgba(34,197,94,0.5)",
    background: "rgba(34,197,94,0.12)",
    color: "#86efac",
    fontSize: 24,
    fontWeight: 900,
    textTransform: "uppercase",
  },
  finalTitle: {
    margin: "34px 0 0",
    fontSize: 92,
    lineHeight: 1.02,
    fontWeight: 950,
  },
  finalCopy: {
    margin: "30px auto 0",
    width: 980,
    fontSize: 34,
    lineHeight: 1.25,
    color: "#cbd5e1",
  },
  finalCta: {
    margin: "54px auto 0",
    width: 360,
    padding: "24px 28px",
    borderRadius: 20,
    border: "1px solid rgba(34,197,94,0.55)",
    background: "linear-gradient(90deg, #22c55e, #a855f7)",
    fontSize: 28,
    fontWeight: 950,
    boxShadow: "0 24px 80px rgba(34,197,94,0.28)",
  },
  progressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 8,
    background: "rgba(255,255,255,0.08)",
  },
  progressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #a855f7, #22c55e)",
  },
};
