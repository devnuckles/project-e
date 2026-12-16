// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "no-console": ["warn", { allow: ["error"] }],
      // A leading underscore marks a parameter required by an interface's
      // shape but unused by this particular implementation (e.g. a fake
      // satisfying a port that always ignores `now`).
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // Nest decorators (e.g. @Injectable(), @Module({...})) are applied for
      // their side effect, not their return value.
      "@typescript-eslint/no-extraneous-class": "off",
      // Repository/use-case ports are interfaces implemented by adapters
      // the type checker can't see are used across module boundaries.
      "@typescript-eslint/no-empty-interface": "off",
    },
  }
);
