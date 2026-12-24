import { forwardRef } from 'react'

export const REPO = 'https://github.com/yusaySafadi/after-hours'

export function Commit({ testId }: { testId: string }) {
  if (__COMMIT__ === 'dev') return <span>Development build</span>
  return (
    <a href={`${REPO}/commit/${__COMMIT__}`} data-testid={testId}>
      {__COMMIT__.slice(0, 7)}
    </a>
  )
}

const RULES: Record<string, string> = {
  "default-src 'self'": 'Anything not covered by another rule can only come from this site.',
  "script-src 'self'": 'Scripts can only come from this site. No script from anywhere else, and none written into the page itself.',
  "style-src 'self'": 'Styles can only come from this site.',
  "connect-src 'self'": 'The page can only make network requests to this site. Links you choose to click, like the one to the source code, still open other sites.',
  "worker-src 'self' blob:":
    'The background worker that reads your export is started from a small block of code the page makes for it, and it loads only its own script from this site. That makes it follow every rule on this list, including the one that stops network requests to other sites.',
  "object-src 'none'": 'No plug-ins or embedded objects.',
  "base-uri 'none'": 'The page cannot change the base address its relative links are built from.',
  "form-action 'none'": 'No form on the page can send anything anywhere.',
}

function policyRules() {
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? ''
  return policy
    .split(';')
    .map((rule) => rule.trim())
    .filter(Boolean)
    .map((rule) => ({ rule, text: RULES[rule] ?? `Rule as written: ${rule}` }))
}

export const CheckPage = forwardRef<HTMLHeadingElement>(function CheckPage(_, heading) {
  const rules = policyRules()
  return (
    <section aria-labelledby="title" className="check">
      <p>
        <a href="#home">Back to After Hours</a>
      </p>
      <h1 id="title" ref={heading} tabIndex={-1}>
        Check it yourself
      </h1>
      <p className="lede">
        You do not have to take our word for it. Your browser can show you every request this page makes. What to look for: every request
        goes to <strong>yusaysafadi.github.io</strong>, including any new requests that appear while you use the demo.
      </p>

      <h2>Watch the network</h2>
      <p className="note">Open the tools first, then load the page, so nothing is missed. Then try the demo and watch the list.</p>

      <h3>Chrome</h3>
      <ol>
        <li>Open After Hours, then press Command+Option+J on a Mac or Ctrl+Shift+J on Windows and Linux.</li>
        <li>Click the Network tab.</li>
        <li>Right-click the column headings and choose Domain.</li>
        <li>Choose Back to After Hours, reload the page, then choose Try with made-up data.</li>
        <li>Check that every row shows yusaysafadi.github.io.</li>
      </ol>

      <h3>Safari</h3>
      <ol>
        <li>Choose Safari, then Settings, then Advanced, and turn on Show features for web developers.</li>
        <li>Open After Hours, then press Option+Command+I.</li>
        <li>Click the Network tab.</li>
        <li>Choose Back to After Hours, reload the page, then choose Try with made-up data.</li>
        <li>Check that every row shows yusaysafadi.github.io.</li>
      </ol>

      <h3>Firefox</h3>
      <ol>
        <li>Open After Hours, then press Command+Option+E on a Mac or Ctrl+Shift+E on Windows and Linux.</li>
        <li>Choose Back to After Hours, reload the page, then choose Try with made-up data.</li>
        <li>Check that the Domain column shows yusaysafadi.github.io on every row.</li>
      </ol>

      <h2>What the security policy blocks</h2>
      <p className="note">
        This page carries a security policy. Your browser enforces it, and it is the exact text this page was built with. In plain words:
      </p>
      <ul>
        {rules.map(({ rule, text }) => (
          <li key={rule} data-testid="rule">
            {text} <code>{rule}</code>
          </li>
        ))}
      </ul>

      <h2>Read the source</h2>
      <ul>
        <li>
          <a href={REPO}>All the source code</a>
        </li>
        <li>
          This page was built from commit <Commit testId="check-commit" />. It is the same commit the footer shows.
        </li>
      </ul>
    </section>
  )
})
