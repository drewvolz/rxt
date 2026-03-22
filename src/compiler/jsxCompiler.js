import * as t from '@babel/types'
import { parsePxtlExpression } from '../parser/pxtlParser.js'

export function compileToJsxAst(pxtlAst) {
  const components = []

  function visitNode(node) {
    if (node.type === 'element') {
      switch (node.name) {
        case 'px:def':
          return compilePxDef(node)
        case 'px:call':
          return compilePxCall(node)
        case 'px:if':
          return compilePxIf(node)
        case 'px:else':
          return compilePxElse(node)
        case 'px:for':
          return compilePxFor(node)
        case 'px:elif':
          return compilePxElif(node)
        case 'px:anif':
          return compilePxAnif(node)
        case 'px:orif':
          return compilePxOrif(node)
        case 'px:while':
          return compilePxWhile(node)
        case 'px:none':
          return compilePxNone(node)
        case 'px:import':
          return compilePxImport(node)
        default:
          return compileRegularElement(node)
      }
    } else if (node.type === 'text') {
      return compileText(node)
    }
  }

  // Helper to flatten children arrays and filter out undefined/null
  function flattenChildren(children) {
    return children.flat(Infinity).filter(Boolean)
  }

  function compilePxCall(node) {
    const fnName = node.attrs.fn
    const argsStr = node.attrs.args || '{}'

    let props = []
    try {
      if (argsStr.startsWith('{') && argsStr.endsWith('}')) {
        const propsObj = eval(`(${argsStr})`)
        props = Object.entries(propsObj).map(([key, value]) =>
          t.jsxAttribute(
            t.jsxIdentifier(key),
            typeof value === 'string'
              ? t.stringLiteral(value)
              : t.jsxExpressionContainer(t.valueToNode(value)),
          ),
        )
      } else if (argsStr.startsWith('[') && argsStr.endsWith(']')) {
        props = [
          t.jsxAttribute(
            t.jsxIdentifier('args'),
            t.jsxExpressionContainer(t.valueToNode(eval(`(${argsStr})`))),
          ),
        ]
      }
    } catch (e) {
      console.warn(`Failed to parse args: ${argsStr}`)
    }

    return t.jsxElement(
      t.jsxOpeningElement(t.jsxIdentifier(fnName), props, true),
      null,
      [],
      true,
    )
  }

  function compilePxIf(node) {
    const condition = node.attrs.test
    const children = flattenChildren(node.children.map(visitNode))
    
    let content
    if (children.length === 1) {
      const child = children[0]
      if (t.isJSXText(child)) {
        content = t.stringLiteral(child.value)
      } else {
        content = child
      }
    } else {
      content = t.jsxFragment(
        t.jsxOpeningFragment(),
        t.jsxClosingFragment(),
        children,
      )
    }

    return t.jsxExpressionContainer(
      t.logicalExpression('&&', t.identifier(condition), content),
    )
  }

  function compilePxElse(node) {
    const children = flattenChildren(node.children.map(visitNode))
    return children.length === 1
      ? children[0]
      : t.jsxFragment(t.jsxOpeningFragment(), t.jsxClosingFragment(), children)
  }

  function compilePxFor(node) {
    const listExpr = node.attrs.in
    const itemName = node.attrs.item || 'item'
    const indexName = node.attrs.index || 'index'
    const children = flattenChildren(node.children.map(visitNode))
    const content =
      children.length === 1
        ? children[0]
        : t.jsxFragment(
            t.jsxOpeningFragment(),
            t.jsxClosingFragment(),
            children,
          )

    return t.jsxExpressionContainer(
      t.callExpression(
        t.memberExpression(t.identifier(listExpr), t.identifier('map')),
        [
          t.arrowFunctionExpression(
            [t.identifier(itemName), t.identifier(indexName)],
            content,
          ),
        ],
      ),
    )
  }

  function compileRegularElement(node) {
    let tagName = node.name
    // px:tagname support
    if (node.attrs && node.attrs['px:tagname']) {
      tagName = node.attrs['px:tagname']
    }
    let attrs = Object.entries(node.attrs || {})
      .filter(([key]) => !key.startsWith('px:'))
      .filter(([key]) => !['px:space', 'px:doctype', 'px:future'].includes(key))
      .map(([key, value]) => {
        const attrName = key === 'class' ? 'className' : key
        return t.jsxAttribute(t.jsxIdentifier(attrName), t.stringLiteral(value))
      })
    // px:attr support (spread attributes)
    if (node.attrs && node.attrs['px:attr']) {
      attrs.push(
        t.jsxSpreadAttribute(t.identifier(node.attrs['px:attr']))
      )
    }
    // Compile and flatten children
    const children = flattenChildren(node.children.map(visitNode))
    let jsxElem = t.jsxElement(
      t.jsxOpeningElement(
        t.jsxIdentifier(tagName),
        attrs,
        children.length === 0,
      ),
      children.length === 0
        ? null
        : t.jsxClosingElement(t.jsxIdentifier(tagName)),
      children,
      children.length === 0,
    )
    // Handle px:if, px:elif, px:anif, px:orif, px:else attributes
    const condAttr = Object.keys(node.attrs || {}).find(
      (k) =>
        k === 'px:if' ||
        k === 'px:elif' ||
        k === 'px:anif' ||
        k === 'px:orif' ||
        k === 'px:else'
    )
    if (condAttr) {
      let condExpr = node.attrs[condAttr]
      if (condAttr === 'px:else') {
        // else: only render if previous conditions failed (not tracked, so always render)
        return jsxElem
      }
      // Ensure right side is always an Expression
      let expr = jsxElem
      if (!t.isExpression(expr)) {
        expr = t.jsxExpressionContainer(expr)
      }
      return t.jsxExpressionContainer(
        t.logicalExpression('&&', t.identifier(condExpr),
          t.isJSXExpressionContainer(expr) ? expr.expression : expr
        )
      )
    }
    return jsxElem
  }

  function compilePxDef(node) {
    const fnName = node.attrs.fn
    const argsStr = node.attrs.args || ''

    const argNames = argsStr
      .split(/[,\s]+/)  // Split on comma or whitespace
      .map((arg) => arg.trim())
      .filter(Boolean)

    const params =
      argNames.length > 0
        ? [
            t.objectPattern(
              argNames.map((name) =>
                t.objectProperty(
                  t.identifier(name),
                  t.identifier(name),
                  false,
                  true,
                ),
              ),
            ),
          ]
        : []

    // Compile children (flattened)
    const children = flattenChildren(node.children.map(visitNode))
    let returnValue
    if (children.length === 1) {
      // Unwrap jsxExpressionContainer for return
      returnValue = children[0]
      if (t.isJSXExpressionContainer(returnValue)) {
        returnValue = returnValue.expression
      }
    } else {
      returnValue = t.jsxFragment(
        t.jsxOpeningFragment(),
        t.jsxClosingFragment(),
        children
      )
    }
    const returnStatement = t.returnStatement(returnValue)

    const component = t.functionDeclaration(
      t.identifier(fnName),
      params,
      t.blockStatement([returnStatement]),
    )

    components.push(component)

    // Don't include in parent's children
    return null
  }

  function compileText(node) {
    const expressions = parsePxtlExpression(node.content)

    if (expressions.length === 1 && expressions[0].type === 'text') {
      return [t.jsxText(expressions[0].value)]
    }

    // Mixed text and expressions
    return expressions.map((expr) => {
      switch (expr.type) {
        case 'text':
          return t.jsxText(expr.value)
        case 'expression':
          return t.jsxExpressionContainer(t.identifier(expr.value))
        case 'px_upar':
        case 'px_cstr':
        case 'px_jstr':
        case 'px_name':
          // For now, treat as identity (could wrap in a function for real use)
          return t.jsxExpressionContainer(t.identifier(expr.value))
        case 'px_note':
          // Ignore notes in output
          return null
        case 'px_if':
          // For now, treat as identity (attribute-level conditional handled elsewhere)
          return t.jsxExpressionContainer(t.identifier(expr.value))
        default:
          return t.jsxText(expr.value)
      }
    }).filter(Boolean)
  }

  function ensureExpression(node) {
    // If node is already an Expression, return as is
    if (t.isExpression(node)) return node
    // If node is JSXText, return as string literal
    if (t.isJSXText(node)) {
      return t.stringLiteral(node.value)
    }
    // If node is a JSXElement or JSXFragment, return as is (they are valid in logical expressions)
    if (t.isJSXElement(node) || t.isJSXFragment(node)) {
      return node
    }
    // If node is a JSXExpressionContainer, extract the expression
    if (t.isJSXExpressionContainer(node)) return node.expression
    // Handle arrays of nodes
    if (Array.isArray(node)) {
      if (node.length === 1) {
        return ensureExpression(node[0])
      } else if (node.length > 1) {
        const exprChildren = node.map(ensureExpression)
        return t.jsxFragment(
          t.jsxOpeningFragment(),
          t.jsxClosingFragment(),
          exprChildren
        )
      }
      return t.stringLiteral('')
    }
    // Otherwise, fallback to string literal
    return t.stringLiteral(String(node))
  }

  function toLogicalExpressionContent(children) {
    // Flatten and filter out null/undefined
    const flat = (Array.isArray(children) ? children : [children]).filter(Boolean)
    // If all are JSXText, join as a single stringLiteral
    if (flat.length > 0 && flat.every(t.isJSXText)) {
      return t.stringLiteral(flat.map(n => n.value).join(''))
    }
    // If single child
    if (flat.length === 1) {
      let content = flat[0]
      if (t.isJSXText(content)) return t.stringLiteral(content.value)
      if (t.isJSXExpressionContainer(content)) return content.expression
      if (t.isJSXElement(content) || t.isJSXFragment(content)) return content
      if (t.isExpression(content)) return content
      return t.stringLiteral(String(content))
    }
    // If mixed, wrap in a fragment
    const frag = t.jsxFragment(
      t.jsxOpeningFragment(),
      t.jsxClosingFragment(),
      flat
    )
    return frag
  }

  function compilePxElif(node) {
    const condition = node.attrs.test
    const children = flattenChildren(node.children.map(visitNode))
    
    let content
    if (children.length === 0) {
      content = t.stringLiteral("")
    } else if (children.length === 1) {
      const child = children[0]
      if (t.isJSXText(child)) {
        content = t.stringLiteral(child.value)
      } else {
        content = ensureExpression(child)
      }
    } else if (children.every(t.isJSXText)) {
      content = t.stringLiteral(children.map(n => n.value).join(''))
    } else {
      // Convert JSXText to string literals first
      const processedChildren = children.map(child => {
        if (t.isJSXText(child)) {
          return t.stringLiteral(child.value)
        }
        return ensureExpression(child)
      })
      content = t.jsxFragment(
        t.jsxOpeningFragment(),
        t.jsxClosingFragment(),
        processedChildren
      )
    }
    
    return t.jsxExpressionContainer(
      t.logicalExpression('&&', t.identifier(condition), content)
    )
  }

  function compilePxAnif(node) {
    const condition = node.attrs.test
    const children = flattenChildren(node.children.map(visitNode))
    
    let content
    if (children.length === 0) {
      content = t.stringLiteral("")
    } else if (children.length === 1) {
      const child = children[0]
      if (t.isJSXText(child)) {
        content = t.stringLiteral(child.value)
      } else {
        content = ensureExpression(child)
      }
    } else if (children.every(t.isJSXText)) {
      content = t.stringLiteral(children.map(n => n.value).join(''))
    } else {
      // Convert JSXText to string literals first
      const processedChildren = children.map(child => {
        if (t.isJSXText(child)) {
          return t.stringLiteral(child.value)
        }
        return ensureExpression(child)
      })
      content = t.jsxFragment(
        t.jsxOpeningFragment(),
        t.jsxClosingFragment(),
        processedChildren
      )
    }
    
    return t.jsxExpressionContainer(
      t.logicalExpression('&&', t.identifier(condition), content)
    )
  }

  function compilePxOrif(node) {
    const condition = node.attrs.test
    const children = flattenChildren(node.children.map(visitNode))
    
    let content
    if (children.length === 0) {
      content = t.stringLiteral("")
    } else if (children.length === 1) {
      const child = children[0]
      if (t.isJSXText(child)) {
        content = t.stringLiteral(child.value)
      } else {
        content = ensureExpression(child)
      }
    } else if (children.every(t.isJSXText)) {
      content = t.stringLiteral(children.map(n => n.value).join(''))
    } else {
      // Convert JSXText to string literals first
      const processedChildren = children.map(child => {
        if (t.isJSXText(child)) {
          return t.stringLiteral(child.value)
        }
        return ensureExpression(child)
      })
      content = t.jsxFragment(
        t.jsxOpeningFragment(),
        t.jsxClosingFragment(),
        processedChildren
      )
    }
    
    return t.jsxExpressionContainer(
      t.logicalExpression('&&', t.identifier(condition), content)
    )
  }

  function compilePxWhile(node) {
    // Not natively supported in JSX, so output a comment and children
    const children = flattenChildren(node.children.map(visitNode))
    return t.jsxFragment(
      t.jsxOpeningFragment(),
      t.jsxClosingFragment(),
      [
        t.jsxExpressionContainer(t.stringLiteral('TODO: px:while not supported in JSX')), 
        ...children
      ]
    )
  }

  function compilePxNone(node) {
    // px:none is always replaced by its children
    return flattenChildren(node.children.map(visitNode))
  }

  function compilePxImport(node) {
    // Not supported in JSX, output a comment
    return t.jsxExpressionContainer(t.stringLiteral('TODO: px:import not supported in JSX'))
  }

  if (pxtlAst) {
    visitNode(pxtlAst)
  }

  return t.program(components)
}
