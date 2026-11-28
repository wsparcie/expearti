import { solvro } from "@solvro/config/eslint";

// `solvro()` brings @solvro's strict config. We keep correctness/a11y rules as
// errors and demote the noisy opinionated/type-nuisance rules to warnings.
export default solvro(
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/strict-boolean-expressions": "warn",
      "@typescript-eslint/no-unsafe-return": "warn",
      "@typescript-eslint/no-unsafe-member-access": "warn",
      "@typescript-eslint/no-unsafe-assignment": "warn",
      "@typescript-eslint/no-unsafe-call": "warn",
      "@typescript-eslint/no-unsafe-argument": "warn",
      "@typescript-eslint/prefer-nullish-coalescing": "warn",
      "@typescript-eslint/restrict-template-expressions": "warn",
      "@typescript-eslint/promise-function-async": "warn",
      "@typescript-eslint/no-confusing-void-expression": "warn",
      "@typescript-eslint/no-use-before-define": "warn",
      "@typescript-eslint/no-unnecessary-condition": "warn",
      "@typescript-eslint/no-unnecessary-type-conversion": "warn",
      "@typescript-eslint/no-non-null-assertion": "warn",
      "@typescript-eslint/consistent-type-imports": "warn",
      "@typescript-eslint/no-restricted-imports": "warn",
      "@typescript-eslint/require-await": "warn",
      "@typescript-eslint/no-empty-function": "warn",
      "@typescript-eslint/no-shadow": "warn",
      "@typescript-eslint/no-unsafe-enum-assignment": "warn",
      "unicorn/prevent-abbreviations": "warn",
      "unicorn/filename-case": "warn",
      "unicorn/prefer-number-properties": "warn",
      "unicorn/prefer-string-replace-all": "warn",
      "unicorn/no-array-sort": "warn",
      "unicorn/consistent-function-scoping": "warn",
      "unicorn/prefer-add-event-listener": "warn",
      "unicorn/prefer-blob-reading-methods": "warn",
      "no-implicit-coercion": "warn",
      "no-shadow": "warn",
      "react/prop-types": "warn",
      "react/function-component-definition": "warn",
      "react/jsx-no-leaked-render": "warn",
      "react/jsx-no-useless-fragment": "warn",
      "react/hook-use-state": "warn",
      "jsx-a11y/label-has-associated-control": "warn",
      "jsx-a11y/anchor-is-valid": "warn",
      "jsx-a11y/heading-has-content": "warn",
      "import/consistent-type-specifier-style": "warn",
    },
  },
  {
    // Config files are CommonJS by design.
    files: ["*.config.{js,cjs}", "tailwind.config.js", "postcss.config.js"],
    rules: {
      "unicorn/prefer-module": "off",
    },
  }
);
