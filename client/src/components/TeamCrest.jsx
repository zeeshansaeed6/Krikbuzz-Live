// A round badge in the team's colour with its short code. Team A and team B each own one colour token.
export function TeamCrest({ team, index, size = 'md' }) {
  const dims = size === 'lg' ? 'h-11 w-11 text-[14px]' : size === 'sm' ? 'h-7 w-7 text-[10px]' : 'h-9 w-9 text-[12px]';
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-wide text-white ${dims} ${index === 0 ? 'bg-crest-a' : 'bg-crest-b'}`}>
      {team.short}
    </span>
  );
}
