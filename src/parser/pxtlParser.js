import { Parser } from 'htmlparser2'

export function parsePxtl(source) {
  let root = null
  let current = null
  const stack = []

  const parser = new Parser({
    onopentag(name, attrs) {
      const node = {
        type: 'element',
        name,
        attrs,
        children: [],
        parent: current,
      }

      if (!root) {
        root = node
      } else {
        current.children.push(node)
      }

      stack.push(current)
      current = node
    },
    ontext(text) {
      if (current && text.trim()) {
        current.children.push({
          type: 'text',
          content: text,
          parent: current,
        })
      }
    },
    onclosetag() {
      current = stack.pop()
    },
  })

  parser.write(source)
  parser.end()

  return root
}

// Parse PXTL expressions like {?_ expr ?}, {?px_upar expr ?}, etc.
export function parsePxtlExpression(text) {
  const expressions = []
  let lastIndex = 0

  // Match all pseudo-PIs
  const regex = /\{\?\s*(?:_|px_text|px_upar|px_cstr|px_jstr|px_name|px_note|px_if|__)\s*([^?]*)\s*\?\}|\{\?\}/g
  let match

  while ((match = regex.exec(text)) !== null) {
    // Add text before expression
    if (match.index > lastIndex) {
      expressions.push({
        type: 'text',
        value: text.slice(lastIndex, match.index),
      })
    }
    if (match[0] === '{?}') {
      // Literal {?}
      expressions.push({ type: 'text', value: '{?' })
    } else {
      // Add expression or note/if
      const piType = match[0].match(/\{\?\s*([_a-zA-Z]+)/)
      const expr = match[1] ? match[1].trim() : ''
      switch (piType && piType[1]) {
        case '_':
        case 'px_text':
          expressions.push({ type: 'expression', value: expr })
          break
        case 'px_upar':
        case 'px_cstr':
        case 'px_jstr':
        case 'px_name':
          expressions.push({ type: piType[1], value: expr })
          break
        case 'px_note':
        case '__':
          // Ignore notes in output
          break
        case 'px_if':
          // Attribute-level conditional (handled elsewhere)
          expressions.push({ type: 'px_if', value: expr })
          break
        default:
          // Unknown, treat as text
          expressions.push({ type: 'text', value: match[0] })
      }
    }
    lastIndex = match.index + match[0].length
  }

  // Add remaining text
  if (lastIndex < text.length) {
    expressions.push({
      type: 'text',
      value: text.slice(lastIndex),
    })
  }

  return expressions.length > 0 ? expressions : [{ type: 'text', value: text }]
}
