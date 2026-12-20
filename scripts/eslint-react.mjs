// The three React checks used by this project, using ESLint 10's SourceCode API.
function nameOf(node) {
  return node?.name ?? node?.value;
}

function calleeName(node) {
  return nameOf(node?.property ?? node);
}

function noChildrenProp(context) {
  const message =
    "Pass children as nested content or as createElement arguments.";
  return {
    JSXAttribute(node) {
      if (node.name.name === "children") context.report({ node, message });
    },
    CallExpression(node) {
      const props = node.arguments[1];
      if (
        calleeName(node.callee) === "createElement" &&
        props?.type === "ObjectExpression" &&
        props.properties.some((prop) => nameOf(prop.key) === "children")
      ) {
        context.report({ node: props, message });
      }
    },
  };
}

function jsxNoUndef(context) {
  const { sourceCode } = context;
  return {
    JSXOpeningElement({ name }) {
      if (name.type === "JSXNamespacedName") return;
      if (name.type === "JSXIdentifier" && /^[a-z]/u.test(name.name)) return;
      let node = name;
      while (node.type === "JSXMemberExpression") node = node.object;
      if (node.name === "this") return;

      let scope = sourceCode.getScope(node);
      while (scope) {
        if (scope.set.has(node.name)) return;
        // Browser globals must not silently substitute for component imports.
        if (scope.type === "module") break;
        scope = scope.upper;
      }
      context.report({ node, message: `'${node.name}' is not defined.` });
    },
  };
}

function requireRenderReturn(context) {
  const returns = new WeakSet();
  return {
    ReturnStatement(node) {
      if (!node.argument) return;
      const fn = context.sourceCode
        .getAncestors(node)
        .findLast((ancestor) =>
          /Function(Expression|Declaration)$/u.test(ancestor.type)
        );
      if (fn) returns.add(fn);
    },
    ":matches(MethodDefinition, PropertyDefinition, Property):exit"(node) {
      if (nameOf(node.key) !== "render") return;
      const owner = node.parent.parent;
      const isComponent =
        (node.parent.type === "ClassBody" && owner.superClass) ||
        (owner.type === "CallExpression" &&
          ["createClass", "createReactClass"].includes(
            calleeName(owner.callee)
          ));
      const fn = node.value;
      if (
        isComponent &&
        fn?.body?.type === "BlockStatement" &&
        !returns.has(fn)
      ) {
        context.report({
          node,
          message: "A render method must return a value.",
        });
      }
    },
  };
}

export default {
  rules: {
    "no-children-prop": { create: noChildrenProp },
    "jsx-no-undef": { create: jsxNoUndef },
    "require-render-return": { create: requireRenderReturn },
  },
};
