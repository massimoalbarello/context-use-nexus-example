export function Symbols() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="symbols" aria-hidden="true">
      <symbol id="add" viewBox="0 0 24 24">
        <path d="M20 12v6a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h7M18.5 2v7M15 5.5h7" />
        <circle cx="8" cy="9" r="1.6" />
        <path d="m2 17 4-4 5 5 5-6 4 4" />
      </symbol>
      <symbol id="close" viewBox="0 0 24 24">
        <path d="m6 6 12 12M6 18 18 6" />
      </symbol>
      <symbol id="lock" viewBox="0 0 24 24">
        <rect x="5" y="10" width="14" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
      </symbol>
      <symbol id="arrow" viewBox="0 0 24 24">
        <path d="m9 5 7 7-7 7" />
      </symbol>
      <symbol id="orbit" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9.5" />
        <circle cx="12" cy="12" r="5.4" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </symbol>
      <symbol id="grid" viewBox="0 0 24 24">
        <rect x="3" y="3" width="7" height="7" rx="1.4" />
        <rect x="14" y="3" width="7" height="7" rx="1.4" />
        <rect x="3" y="14" width="7" height="7" rx="1.4" />
        <rect x="14" y="14" width="7" height="7" rx="1.4" />
      </symbol>
    </svg>
  );
}
export function Icon({ name }: { name: 'add' | 'lock' | 'grid' | 'orbit' | 'arrow' | 'close' }) {
  return (
    <svg aria-hidden="true">
      <use href={`#${name}`} />
    </svg>
  );
}
