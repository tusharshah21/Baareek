/** Import boundaries from CONSTRAINTS.md. Every rule is an error, or it would not block. */
module.exports = {
  forbidden: [
    {
      name: 'label-core-is-pure',
      comment: 'label-core may import only itself and zod: no network, AI, database or Node modules.',
      severity: 'error',
      from: { path: '^packages/label-core/src' },
      to: { pathNot: ['^packages/label-core/src', '(^|/)node_modules/zod/'] },
    },
    {
      name: 'only-sarvam-package-uses-the-sdk',
      severity: 'error',
      from: { pathNot: '^packages/sarvam/' },
      to: { path: '(^|/)sarvamai(/|$)' },
    },
    {
      name: 'screens-never-reach-sarvam',
      comment: 'Only the server part of the app may use the Sarvam package, because it holds the key.',
      severity: 'error',
      from: { path: '^apps/web/', pathNot: '^apps/web/(app/api|server|test)/' },
      to: { path: ['^packages/sarvam/', '^apps/web/server/'], dependencyTypesNot: ['type-only'] },
    },
    { name: 'no-unresolvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(private|reports|coverage|\\.next|test-results|\\.stryker-tmp|compile-fail)(/|$)' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'types', 'node', 'default'] },
  },
};
