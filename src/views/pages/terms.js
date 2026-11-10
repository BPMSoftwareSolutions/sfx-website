// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero } from '../components.js';
import { site } from '../../content/site.js';

export const EFFECTIVE_DATE = { iso: '2026-11-10', label: 'November 10, 2026' };

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const org = site.legalName;
  const sections = [
    ['acceptance', 'Acceptance of these terms'],
    ['use', 'Using the website'],
    ['submissions', 'Information you submit'],
    ['ip', 'Intellectual property'],
    ['product-info', 'Product information'],
    ['third-party', 'Third-party links'],
    ['disclaimer', 'Disclaimer'],
    ['liability', 'Limitation of liability'],
    ['changes', 'Changes'],
    ['law', 'Governing law'],
    ['contact', 'Contact'],
  ];

  const body = html`
${pageHero({
  kicker: 'Legal',
  title: 'Terms of use',
  sub: html`The terms that govern your use of the ${site.name} website. Effective <time datetime="${EFFECTIVE_DATE.iso}">${EFFECTIVE_DATE.label}</time>.`,
})}
<section class="section c-legal" aria-label="Terms of use">
  <div class="wrap c-legal-wrap">
    <nav class="c-toc" aria-label="On this page">
      <h2 class="c-toc-title">On this page</h2>
      <ol>${sections.map(([id, label]) => html`<li><a href="#${id}">${label}</a></li>`)}</ol>
    </nav>
    <div class="prose">
      <h2 id="acceptance">Acceptance of these terms</h2>
      <p>This website is operated by ${org} (“${org}”, “we”, “us”). By accessing or using the website you agree to these terms. If you do not agree, please do not use the website. Use of the ${site.name} product is governed by separate agreements that you enter into with us.</p>

      <h2 id="use">Using the website</h2>
      <p>You may use the website for lawful purposes only. You agree not to:</p>
      <ul>
        <li>use the website in any way that breaks applicable laws or regulations;</li>
        <li>attempt to gain unauthorised access to the website, its infrastructure or any related systems;</li>
        <li>interfere with or disrupt the website, including by introducing malicious code or placing an unreasonable load on it;</li>
        <li>submit forms automatically, in bulk, or with false or misleading information; or</li>
        <li>copy, scrape or reproduce the website’s content for commercial purposes without our written permission.</li>
      </ul>

      <h2 id="submissions">Information you submit</h2>
      <p>When you submit a form, you confirm that the information is accurate and that you are entitled to share it. You give us permission to use it to respond to you and as described in our <a href="/privacy">Privacy policy</a>. If you share ideas or feedback with us, you agree that we may use them without any obligation to you.</p>

      <h2 id="ip">Intellectual property</h2>
      <p>The website and its content — including text, graphics, logos, illustrations and code — are owned by ${org} or its licensors and are protected by intellectual property laws. You may view and share links to the website for personal or internal business purposes. No other rights are granted, and the ${site.name} name and logo may not be used without our prior written permission.</p>

      <h2 id="product-info">Product information</h2>
      <p>Descriptions of the ${site.name} product on this website are provided for general information. Features, availability and roadmap items may change without notice, and early access is offered at our discretion. Nothing on the website is an offer or commitment to provide any product, feature or service; any such commitment is made only in a signed agreement.</p>

      <h2 id="third-party">Third-party links</h2>
      <p>The website may reference or link to third-party websites and services. We do not control them and are not responsible for their content, policies or practices.</p>

      <h2 id="disclaimer">Disclaimer</h2>
      <p>The website is provided “as is” and “as available”. To the fullest extent permitted by law, ${org} disclaims all warranties, express or implied, including warranties of merchantability, fitness for a particular purpose, non-infringement and that the website will be uninterrupted, secure or error-free.</p>

      <h2 id="liability">Limitation of liability</h2>
      <p>To the fullest extent permitted by law, ${org} will not be liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of profits, data or goodwill, arising from or relating to your use of the website. Nothing in these terms limits liability that cannot be limited under applicable law.</p>

      <h2 id="changes">Changes</h2>
      <p>We may update these terms from time to time. The effective date at the top of this page shows when they were last changed. Continuing to use the website after an update means you accept the revised terms.</p>

      <h2 id="law">Governing law</h2>
      <p>These terms are governed by the laws of the jurisdiction in which ${org} is organized, without regard to its conflict-of-law rules. Disputes relating to these terms or the website will be resolved in the courts of that jurisdiction, unless applicable law requires otherwise.</p>

      <h2 id="contact">Contact</h2>
      <p>Questions about these terms? <a href="/contact?topic=other">Contact us</a>.</p>
    </div>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
