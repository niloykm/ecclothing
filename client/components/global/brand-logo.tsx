export function VeloraLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 8.5L10.5 5L16 18.5V27.5L6.5 16.5L4 8.5Z"
        className="fill-[#4465c8] dark:fill-[#6f96ff]"
      />
      <path
        d="M28 8.5L21.5 5L16 18.5V27.5L25.5 16.5L28 8.5Z"
        className="fill-[#2d4696] dark:fill-[#4c74e6]"
      />
      <path
        d="M12.6 5H19.4L16 12.6L12.6 5Z"
        className="fill-foreground"
      />
    </svg>
  );
}
