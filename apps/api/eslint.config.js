import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Dérogation documentée : les tests et le générateur de démonstration (jamais exécuté en
    // production, refusé par la configuration) utilisent des assertions non-null sur des
    // invariants garantis par construction. Le code de production reste strict.
    files: ['test/**/*.ts', 'src/providers/demo/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
