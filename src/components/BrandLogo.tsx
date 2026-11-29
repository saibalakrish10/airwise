export function BrandLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#292524" />
      <path
        d="M9.5 14.5C12.5 14.5 14.2 12 17.5 12C20.3 12 22 13.7 22 15.8C22 17.9 20.3 19.5 18 19.5H9.5"
        stroke="#F5F5F4"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9.5 23.5H23.5C25.4 23.5 26.8 22.1 26.8 20.3C26.8 18.6 25.4 17.3 23.8 17.3"
        stroke="#A8A29E"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

