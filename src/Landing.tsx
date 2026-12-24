import type { Ref } from 'react'

type Props = { heading: Ref<HTMLHeadingElement>; onOpen: () => void; onDemo: () => void }

export function Landing({ heading, onOpen, onDemo }: Props) {
  return (
    <section aria-labelledby="title">
      <h1 id="title" ref={heading} tabIndex={-1}>
        Look back at your own nights
      </h1>
      <p className="lede">
        After Hours opens your Grindr data export right here in your browser, so you can explore it. Your export never leaves this
        page and nothing is saved.
      </p>
      <div className="choices">
        <button type="button" className="choice" aria-describedby="open-note" onClick={onOpen}>
          Open your export
        </button>
        <button type="button" className="choice" onClick={onDemo}>
          Try with made-up data
        </button>
      </div>
      <p className="note" id="open-note">
        Choose the folder you extracted from your Grindr export. Your browser may say it will upload the files. It only lets this page read them, and nothing is sent anywhere.
      </p>
      <p className="note">
        <a href="#check">Check it yourself</a>: see for yourself that nothing leaves your browser.
      </p>
      <p className="note">Not affiliated with Grindr.</p>
    </section>
  )
}
