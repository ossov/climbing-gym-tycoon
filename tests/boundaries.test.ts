import { expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/{sim,world,shared}/**/*.ts', { query: '?raw', import: 'default', eager: true });

const RULES: { folder: string; banned: RegExp; why: string }[] = [
  { folder: '/sim/', banned: /from ['"](three|.*\/(world|ui|net)\/)/, why: 'the simulation must run without graphics, UI or network' },
  { folder: '/sim/', banned: /Math\.random|Date\.now|new Date|performance\.now/, why: 'the simulation must be deterministic; use sim/random.ts and state.tick' },
  { folder: '/world/', banned: /from ['"].*\/(sim|ui|net)\//, why: 'the world may only depend on shared/contract.ts' },
  { folder: '/shared/', banned: /from ['"]/, why: 'the contract depends on nothing' },
];

it.each(RULES)('$folder: $why', ({ folder, banned }) => {
  const inFolder = Object.entries(files).filter(([path]) => path.includes(folder));
  expect(inFolder.length).toBeGreaterThan(0);
  expect(inFolder.filter(([, source]) => banned.test(source)).map(([path]) => path)).toEqual([]);
});
