# rxt

Convert PXTL templates to React JSX components.

## Quick Start

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Compile a PXTL file to JSX:**

   ```bash
   node src/cli.js examples/greeting.rxt -o examples/greeting.jsx
   ```

3. **Watch for changes and auto-compile:**

   ```bash
   node src/cli.js examples/greeting.rxt --watch
   ```

4. **Use programmatically in Node.js:**

   ```js
   import { compilePxtlToJsx } from './src/index.js'

   const pxtlCode = `
   <px:def fn="MyComponent" args="name">
     <div>Hello, {?_ name ?}!</div>
   </px:def>
   `

   const jsxCode = compilePxtlToJsx(pxtlCode)
   console.log(jsxCode)
   ```

## Usage

### CLI

```bash
# Compile single file
node src/cli.js examples/greeting.rxt -o examples/greeting.jsx

# Watch mode
node src/cli.js examples/greeting.rxt --watch
```

### Programmatic

```javascript
import { compilePxtlToJsx } from './src/index.js'

const pxtlCode = `
<px:def fn="MyComponent" args="name">
  <div>Hello, {?_ name ?}!</div>
</px:def>
`

const jsxCode = compilePxtlToJsx(pxtlCode)
console.log(jsxCode)
```

## PXTL Syntax Support

- ✅ `<px:def>` - Function components
- ✅ `<px:call>` - Component calls
- ✅ `<px:if>`, `<px:elif>`, `<px:anif>`, `<px:orif>`, `<px:else>` - Full conditional suite
- ✅ `<px:for>` - Lists/iteration
- ✅ `<px:none>` - Null element (unwraps children)
- ✅ `{?_ expr ?}` - Expressions
- ✅ `px:if`, `px:elif`, `px:anif`, `px:orif`, `px:else` attributes (attribute-level conditionals)
- ✅ `px:tagname`, `px:attr` attributes (dynamic tag names and spread attributes)
- ✅ Notes and pseudo-PIs (e.g., `{?px_note ... ?}`)
- 🚧 `<px:while>` - Loops (placeholder, not real loop)
- 🚧 `<px:import>` - Imports (placeholder, not implemented)

## Examples

### Greeting Example

`examples/greeting.rxt`:

```xml
<px:def fn="Greeting" args="name, isVip">
  <div class="greeting-container">
    <px:if test="isVip">
      <h1 class="vip">VIP Welcome, {?_ name ?}!</h1>
    </px:if>
    <px:else>
      <h1>Hello, {?_ name ?}!</h1>
    </px:else>
    <p>Nice to see you today.</p>
  </div>
</px:def>
```

Compiled JSX (`examples/greeting.jsx`):

```javascript
import React from 'react'

export function Greeting({ name, isVip }) {
  return (
    <div className="greeting-container">
      {isVip ? (
        <h1 className="vip">VIP Welcome, {name}!</h1>
      ) : (
        <h1>Hello, {name}!</h1>
      )}
      <p>Nice to see you today.</p>
    </div>
  )
}
```
