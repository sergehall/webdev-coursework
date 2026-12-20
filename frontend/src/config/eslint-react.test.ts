import { ESLint } from "eslint";
import { expect, it } from "vitest";

const eslint = new ESLint();

async function lintComponent(code: string) {
  const [result] = await eslint.lintText(code, {
    filePath: "src/Component.tsx",
  });
  return result.messages.map(({ ruleId, severity }) => [ruleId, severity]);
}

it.each([
  ["export default <Missing />", "jsx-no-undef"],
  ["export default <Missing.Icon />", "jsx-no-undef"],
  ["export default <div children='content' />", "no-children-prop"],
  [
    "import React from 'react'; React.createElement('div', {children: 1})",
    "no-children-prop",
  ],
  [
    "import { Component } from 'react'; export class View extends Component { render() { [1].map(x => { return x }) } }",
    "require-render-return",
  ],
  [
    "import React from 'react'; export default React.createClass({ render() {} })",
    "require-render-return",
  ],
])("rejects invalid React code with %s", async (code, rule) => {
  expect(await lintComponent(code)).toContainEqual([`react/${rule}`, 2]);
});

it("accepts scoped JSX references, nested children and render returns", async () => {
  expect(
    await lintComponent(`
      import { Component } from "react";
      export class View extends Component {
        render() {
          const UI = this.props.ui;
          return <div><UI.Icon /></div>;
        }
      }
    `)
  ).toEqual([]);
});
