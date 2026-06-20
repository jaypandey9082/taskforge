import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextVitals,
  {
    ignores: [
      ".agents/**",
      ".next/**",
      "node_modules/**",
      "out/**",
      "cache/**",
      "broadcast/**",
    ],
  },
];

export default eslintConfig;
