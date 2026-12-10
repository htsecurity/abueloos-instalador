const STACK_FRAME = /^\s*at\s/
const EXCEPTION_BANNER = /^Exception occurred while executing/

/** First line that says something: skips blanks, the "Exception occurred" banner and Java stack frames. */
export function firstMeaningfulLine(output: string): string {
  const lines = output.split(/\r?\n/).map((line) => line.trim())
  return lines.find((line) => line !== '' && !EXCEPTION_BANNER.test(line) && !STACK_FRAME.test(line)) ?? ''
}
