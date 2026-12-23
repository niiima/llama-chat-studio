/*
 * The LlamaChat Studio mark: a speech bubble that is also a llama.
 * public/icon.svg and the favicon show the same drawing on a tile.
 */
export default function Logo({ className }) {
  return (
    <svg
      viewBox="8 4 48 58"
      className={className}
      aria-hidden="true"
    >
      <g fill="var(--app-accent)">
        <path d="M20 26C15 20 12.5 13 14 7.5c.4-1.6 2.2-2 3.4-.9C22 10.5 25 16 26 22ZM44 26C49 20 51.5 13 50 7.5c-.4-1.6-2.2-2-3.4-.9C42 10.5 39 16 38 22Z" />
        <circle cx="25" cy="20.5" r="5.5" />
        <circle cx="32" cy="17.5" r="6.5" />
        <circle cx="39" cy="20.5" r="5.5" />
        <path d="M25 20h14a14 14 0 0 1 14 14v6a14 14 0 0 1-14 14H25l-9.3 6.2A1.8 1.8 0 0 1 13 58.7V48a14 14 0 0 1-2-7.5V34a14 14 0 0 1 14-14Z" />
      </g>

      <ellipse cx="32" cy="43" rx="10" ry="8" fill="#fff1d0" />

      <g fill="#1a1d3a">
        <circle cx="20.5" cy="33" r="2.7" />
        <circle cx="43.5" cy="33" r="2.7" />
        <path
          d="M29 40.5h6l-3 2.8ZM32 43.3V46"
          stroke="#1a1d3a"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
