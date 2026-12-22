const testObjects = "/^(describe|it|test|suite)$/";
const testModifiers = "/^(only|skip|todo|fixme)$/";

export const qualityRules = {
  "no-unreachable": "error",
  "no-unreachable-loop": "error",
  "no-constant-condition": "error",
  "no-fallthrough": "error",
  "no-self-compare": "error",
  "no-template-curly-in-string": "error",
  "array-callback-return": "error",
  "no-empty": ["error", { allowEmptyCatch: false }],
  "no-useless-catch": "error",
  "no-unsafe-finally": "error",
  "no-throw-literal": "error",
  "prefer-promise-reject-errors": "error",
  "no-unused-private-class-members": "error",
  "no-unused-expressions": "off",
  "@typescript-eslint/no-unused-expressions": "error",
  complexity: ["error", 15],
  "max-depth": ["error", 4],
  "max-params": ["error", 5],
  "max-nested-callbacks": ["error", 4],
  "@typescript-eslint/ban-ts-comment": "error",
  "no-restricted-syntax": [
    "error",
    {
      selector: `CallExpression > MemberExpression.callee[object.name=${testObjects}][property.name=${testModifiers}]`,
      message:
        "Testi ne smejo biti izolirani (.only) ali preskočeni (.skip, .todo, .fixme).",
    },
    {
      selector: `CallExpression > MemberExpression.callee[object.property.name=/^(describe|serial|parallel)$/][property.name=${testModifiers}]`,
      message:
        "Testi ne smejo biti izolirani (.only) ali preskočeni (.skip, .todo, .fixme).",
    },
    {
      selector:
        "CallExpression[callee.name=/^(xdescribe|xit|xtest|fdescribe|fit)$/]",
      message:
        "Testi ne smejo biti izolirani (fit, fdescribe) ali preskočeni (xit, xdescribe).",
    },
    {
      selector:
        "ThrowStatement > NewExpression[arguments.0.value=/not.?(yet.?)?implemented|^todo|^fixme/i]",
      message: "Nedokončana implementacija.",
    },
    {
      selector:
        "ThrowStatement > NewExpression > TemplateLiteral.arguments:first-child > TemplateElement[value.raw=/not.?(yet.?)?implemented|^todo|^fixme/i]",
      message: "Nedokončana implementacija.",
    },
  ],
};
