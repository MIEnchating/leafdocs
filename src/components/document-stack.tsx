// Keep the illustration tied to the active surface and accent in both themes.
export function DocumentStack() {
  return (
    <svg className="document-stack" viewBox="0 0 360 160" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeOpacity=".25" strokeDasharray="3 5">
        <path d="m10 90 190-88M22 155 342 7M127 159 350 56M20 30l270 126M118 4l224 104M8 66l192 89" />
      </g>
      <g stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5">
        <path d="m80 98 122-57 92 42-122 57Z" fill="currentColor" />
        <path d="m80 91 122-57 92 42-122 57Z" fill="var(--accent-light)" />
        <path d="m80 81 122-57 92 42-122 57Z" fill="var(--paper)" />
        <path d="m80 65 122-57 92 42-122 57Z" fill="var(--paper)" />
      </g>
      <g transform="matrix(1 -.466 1 .46 105 65)" fill="currentColor">
        <rect width="23" height="23" rx="4" />
        <path d="M5 7h13M5 11h9M5 15h6" stroke="var(--paper)" strokeWidth="1.6" />
        <rect x="32" y="4" width="53" height="5" rx="2" />
        <rect x="32" y="15" width="38" height="3" rx="1.5" opacity=".5" />
        {[94, 75, 86, 47].map((width, i) => (
          <rect key={width} y={34 + i * 9} width={width} height="3" rx="1.5" opacity=".35" />
        ))}
      </g>
      <path d="M49 45h10m-5-5v10m238 69h10m-5-5v10" stroke="currentColor" />
    </svg>
  );
}
