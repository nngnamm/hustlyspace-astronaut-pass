export function CosmosBackdrop() {
  return (
    <div className="cosmos-backdrop" aria-hidden="true">
      <div className="cosmos-backdrop__top-navy" />
      <div className="cosmos-backdrop__grid" />
      <svg
        className="cosmos-backdrop__svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <ellipse
          cx="1180"
          cy="120"
          rx="520"
          ry="180"
          transform="rotate(-12 1180 120)"
          stroke="rgba(255, 255, 255, 0.035)"
          strokeWidth="1"
        />
        <ellipse
          cx="220"
          cy="780"
          rx="440"
          ry="160"
          transform="rotate(10 220 780)"
          stroke="rgba(243, 156, 156, 0.03)"
          strokeWidth="1"
          strokeDasharray="3 9"
        />
        <circle cx="210" cy="150" r="1" fill="rgba(255, 255, 255, 0.18)" />
        <circle cx="620" cy="112" r="1" fill="rgba(255, 255, 255, 0.15)" />
        <circle cx="1090" cy="190" r="1.1" fill="rgba(243, 156, 156, 0.2)" />
        <circle cx="1290" cy="480" r="1" fill="rgba(255, 255, 255, 0.12)" />
      </svg>
    </div>
  );
}
