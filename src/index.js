import { parsePxtl } from './parser/pxtlParser.js'
import { compileToJsxAst } from './compiler/jsxCompiler.js'
import generateModule from '@babel/generator'
import prettier from 'prettier'

export async function compilePxtlToJsx(source) {
  try {
    const pxtlAst = parsePxtl(source)
    const jsxAst = compileToJsxAst(pxtlAst)
    const generate = generateModule.default || generateModule

    const result = generate(jsxAst, {
      retainLines: false,
      compact: false,
    })

    const formatted = await prettier.format(result.code, {
      parser: 'babel',
      ...((await prettier.resolveConfig(process.cwd())) || {}),
    })

    return formatted
  } catch (error) {
    throw new Error(`Compilation failed: ${error.message}`)
  }
}
