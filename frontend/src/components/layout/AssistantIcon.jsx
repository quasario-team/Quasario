// The icon of the assistant, one for the whole app: a round ripple. Two open rings turn
// against each other around a solid centre, so it reads as a circle with waves and stays
// clear at 18-20px. It takes the colour of the text around it (currentColor).
export function AssistantIcon({ className, ...rest }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <circle cx="12" cy="12" r="9.2" strokeDasharray="43 14.8" transform="rotate(-60 12 12)" />
      <circle cx="12" cy="12" r="5.4" strokeDasharray="24.5 9.4" transform="rotate(110 12 12)" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
