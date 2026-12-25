import Link from "next/link";
export default function ColorShadesArticle() {
  return (
    <article className="prose prose-lg max-w-4xl mx-auto py-12 px-6 bg-[var(--color-surface-base)] rounded-xl shadow-lg">
      <header>
        <h2 className="text-4xl font-bold text-[var(--color-text-primary)] mb-6">
          How to create color shades and gradients
        </h2>
        <p className="text-xl text-[var(--color-text-secondary)]">
          Discover how to generate stunning color gradients and palettes for
          your designs with this free, powerful tool.
        </p>
      </header>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          ✨ What is a Color Shades Generator?
        </h2>
        <p>
          A color shades generator creates smooth transitions between two
          colors, producing a range of shades in between. Whether you&apos;re a
          designer, developer, or artist, this tool empowers you to:
        </p>
        <ul className="list-disc pl-6 space-y-2 my-4">
          <li>Design cohesive color systems for UI/UX projects</li>
          <li>Generate gradient stops for CSS backgrounds</li>
          <li>Create accessible color palettes with consistent contrast</li>
          <li>Develop theme variations for light and dark modes</li>
        </ul>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          🎨 Why Use a Color Shades Generator?
        </h2>
        <p>
          Color gradients are essential in modern design. Here’s when and why to
          use this tool:
        </p>
        <div className="grid md:grid-cols-2 gap-6 mt-6">
          <div className="bg-[var(--color-surface-subtle)] p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-3">Web Design Projects</h3>
            <p>
              Generate hover states, background variations, or color scales for
              data visualizations that align with your brand.
            </p>
          </div>
          <div className="bg-[var(--color-surface-subtle)] p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-3">Mobile App Development</h3>
            <p>
              Create material design shades or smooth transitions for app
              interfaces with precise color interpolation.
            </p>
          </div>
          <div className="bg-[var(--color-surface-subtle)] p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-3">Data Visualization</h3>
            <p>
              Build perceptually uniform color scales for charts and graphs to
              represent data effectively.
            </p>
          </div>
          <div className="bg-[var(--color-surface-subtle)] p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-3">Branding & Identity</h3>
            <p>
              Expand your brand colors into full palettes while maintaining
              harmony and consistency.
            </p>
          </div>
        </div>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          ⚡ How Our Tool Excels
        </h2>
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium flex items-center">
              <span className="bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)] p-2 rounded-full mr-3">
                1
              </span>
              Precision Color Control
            </h3>
            <p>
              Using advanced interpolation via tinycolor2, our tool ensures
              perceptually uniform gradients that look natural and professional.
            </p>
          </div>
          <div>
            <h3 className="text-lg font-medium flex items-center">
              <span className="bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)] p-2 rounded-full mr-3">
                2
              </span>
              Developer-Friendly Features
            </h3>
            <p>
              Copy HEX, RGB, or HSL values with one click for seamless
              integration into CSS or design systems.
            </p>
          </div>
          <div>
            <h3 className="text-lg font-medium flex items-center">
              <span className="bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)] p-2 rounded-full mr-3">
                3
              </span>
              Instant Access
            </h3>
            <p>
              No signups, no downloads—just start creating gradients instantly
              in your browser.
            </p>
          </div>
        </div>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          🧠 The Science of Color Shades
        </h2>
        <p>
          Effective shade generation goes beyond simple math. Our tool
          leverages:
        </p>
        <ul className="list-disc pl-6 space-y-2 my-4">
          <li>
            <strong>Perceptual Uniformity:</strong> Evenly spaced shades for the
            human eye
          </li>
          <li>
            <strong>Lightness Control:</strong> Consistent contrast across the
            gradient
          </li>
          <li>
            <strong>Color Psychology:</strong> Retains the emotional essence of
            your colors
          </li>
        </ul>
        <p>
          This approach ensures your palettes shine in real-world applications,
          outperforming basic RGB blending.
        </p>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          💡 How to Use Color Shades in Web Design
        </h2>
        <p>
          Gradients can elevate your designs. Here’s how to apply them
          effectively:
        </p>
        <div className="space-y-4 mt-4">
          <div className="border-l-4 border-[var(--color-primary)] pl-4 py-2 bg-[var(--color-primary-soft)]">
            <h3 className="font-medium text-lg">UI Design</h3>
            <p>
              Use 3-5 shades for buttons or cards—darker for pressed states,
              lighter for hovers.
            </p>
          </div>
          <div className="border-l-4 border-[var(--color-accent)] pl-4 py-2 bg-[var(--color-accent-soft)]">
            <h3 className="font-medium text-lg">Data Visualization</h3>
            <p>Opt for 7-9 shades for charts; test in grayscale for clarity.</p>
          </div>
          <div className="border-l-4 border-[var(--color-success)] pl-4 py-2 bg-[var(--color-success-bg)]">
            <h3 className="font-medium text-lg">Accessibility</h3>
            <p>
              Ensure WCAG-compliant contrast between text and background shades.
            </p>
          </div>
        </div>
        <p className="mt-4">
          Example CSS usage: ```css .button ( background-color: #4a90e2; )
          .button:hover ( background-color: #6aa8f0; /* Generated shade */ ) ```
        </p>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          🚀 Get Started with Gradient Design
        </h2>
        <p>
          Ready to enhance your projects? Our **Color Shades Generator** is
          free, fast, and packed with features to streamline your workflow.
          Explore related tools like [color pickers](#) or [contrast
          checkers](#) to complete your design toolkit.
        </p>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          Start from a product role, not a random color
        </h2>
        <p>
          The quick scales cover common product roles such as brand systems, SaaS
          indigo, commerce rose, healthcare teal, warning amber, neutral slate,
          creator violet, data cyan, success lime, and high-contrast UI. Pick the
          closest intent first, then replace the endpoints with your real brand
          colors. This is usually faster and safer than guessing intermediate
          shades one by one.
        </p>
      </section>

      <section className="my-10">
        <h2 className="text-3xl font-semibold text-[var(--color-text-primary)] mb-4">
          Choosing 9, 10, or 11 shade tokens
        </h2>
        <p>
          Nine-step scales are compact and easy to scan. Ten-step scales match the
          familiar 50&ndash;900 token shape used by many design systems, while eleven
          steps add a 950 endpoint for very dark surfaces and borders. More steps are
          useful only when each token has a clear semantic role; otherwise they add
          maintenance without improving the interface.{" "}
          <Link href="/guides/design-tokens-explained" className="font-semibold underline underline-offset-4">See how roles work in two themes</Link>.
        </p>
      </section>

      <footer className="mt-12 text-center text-[var(--color-text-secondary)]">
        <p>
          Elevate your design game today with our free Color Shades
          Generator—perfect for web design, app development, and more!
        </p>
        <p className="mt-4 font-medium">
          Questions or feedback? Let us know how we can make this tool even
          better for you.
        </p>
      </footer>
    </article>
  );
}
