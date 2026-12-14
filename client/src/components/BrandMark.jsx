export default function BrandMark({ size = 'md' }) {
  const boxSize = size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const svgSize = size === 'lg' ? 22 : 18;
  return (
    <span
      className={`inline-flex items-center justify-center ${boxSize} rounded-DEFAULT bg-emerald text-light-on-primary shadow-sm shrink-0`}
    >
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3c6.667 0 6.667-10 0-10" />
      </svg>
    </span>
  );
}
