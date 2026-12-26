export type Colour = 'red' | 'yellow' | 'blue' | 'green';
export const COLOURS = { red: 'colour.red', yellow: 'colour.yellow', blue: 'colour.blue', green: 'colour.green' } as const;
const INK: Record<Colour, string> = { red: '#c8102e', yellow: '#f5c400', blue: '#1f5fbf', green: '#1b8a3a' };
export const isColour = (name: string | null): name is Colour => name !== null && name in COLOURS;

/** The only place in the app with colour (SPEC section 14). The word beside it says the same. */
export function Diamond({ colour }: { colour: Colour }) {
  return (
    <svg className="diamond" data-diamond={colour} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 3 97 50H3Z" fill="#fff" stroke="#1b1a17" strokeWidth="4" />
      <path d="M3 50H97L50 97Z" fill={INK[colour]} stroke="#1b1a17" strokeWidth="4" />
    </svg>
  );
}
