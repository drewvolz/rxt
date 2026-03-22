import { program } from 'commander'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { watch } from 'chokidar'
import chalk from 'chalk'
import { compilePxtlToJsx } from './index.js'
import path from 'path'

program
  .name('rxt')
  .description('Compile PXTL templates to React JSX')
  .version('1.0.0')

program
  .argument('<input>', 'Input PXTL file')
  .option('-o, --output <file>', 'Output JSX file')
  .option('-w, --watch', 'Watch for changes')
  .action((input, options) => {
    const inputPath = path.resolve(input)
    const outputPath = options.output
      ? path.resolve(options.output)
      : inputPath.replace(/\.rxt$/, '.jsx')

    function compile() {
      try {
        if (!existsSync(inputPath)) {
          console.error(chalk.red(`Error: File ${inputPath} not found`))
          return
        }

        const source = readFileSync(inputPath, 'utf8')
        // Support async compilePxtlToJsx
        Promise.resolve(compilePxtlToJsx(source))
          .then((compiled) => {
            writeFileSync(outputPath, compiled)
            console.log(
              chalk.green(`✓ Compiled ${input} → ${path.basename(outputPath)}`),
            )
          })
          .catch((error) => {
            console.error(chalk.red(`✗ Compilation failed: ${error.message}`))
          })
      } catch (error) {
        console.error(chalk.red(`✗ Compilation failed: ${error.message}`))
      }
    }

    // Initial compilation
    compile()

    // Watch mode
    if (options.watch) {
      console.log(chalk.blue(`👀 Watching ${input} for changes...`))
      watch(inputPath).on('change', () => {
        console.log(chalk.yellow(`📝 File changed, recompiling...`))
        compile()
      })
    }
  })

program.parse()
