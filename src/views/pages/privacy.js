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
    ['who-we-are', 'Who we are'],
    ['what-we-collect', 'Information we collect'],
    ['how-we-use', 'How we use information'],
    ['legal-bases', 'Legal bases'],
    ['sharing', 'How we share information'],
    ['transfers', 'International transfers'],
    ['retention', 'How long we keep information'],
    ['security', 'Security'],
    ['your-rights', 'Your rights and choices'],
    ['children', 'Children'],
    ['changes', 'Changes to this policy'],
    ['contact', 'Contact us'],
  ];

  const body = html`
${pageHero({
  kicker: 'Legal',
  title: 'Privacy policy',
  sub: html`How ${org} collects, uses and protects information submitted through this website. Effective <time datetime="${EFFECTIVE_DATE.iso}">${EFFECTIVE_DATE.label}</time>.`,
})}
<section class="section c-legal" aria-label="Privacy policy">
  <div class="wrap c-legal-wrap">
    <nav class="c-toc" aria-label="On this page">
      <h2 class="c-toc-title">On this page</h2>
      <ol>${sections.map(([id, label]) => html`<li><a href="#${id}">${label}</a></li>`)}</ol>
    </nav>
    <div class="prose">
      <h2 id="who-we-are">Who we are</h2>
      <p>This website is operated by ${org} (“${org}”, “we”, “us”). This policy explains how we handle personal information collected through this website, including the early-access and contact forms. Use of the ${site.name} product itself is governed by the agreements you enter into with us when you become a customer.</p>

      <h2 id="what-we-collect">Information we collect</h2>
      <h3>Information you give us</h3>
      <p>We only collect personal information that you choose to submit through our forms:</p>
      <ul>
        <li><strong>Early-access requests:</strong> your name, work email, company, role, team size, what you would hand to an agent first, and whether you want to receive product updates.</li>
        <li><strong>Contact requests:</strong> your name, work email, company, the topic of your message, team size, your message and, if you are applying for a job, the role you are applying for.</li>
      </ul>
      <p>Please don’t include sensitive information (such as health or financial information) in free-text fields.</p>
      <h3>Information collected automatically</h3>
      <p>Like most websites, our hosting infrastructure records standard technical information when you visit, such as your IP address, browser user agent, the pages you request, the referring page, and the date and time of the request. We also collect operational telemetry — for example request timings and error reports — through Microsoft Azure Application Insights so that we can keep the site fast, available and secure.</p>
      <h3>What we don’t collect</h3>
      <p>This website does not use cookies. We do not use advertising networks, third-party analytics or tracking pixels, social media widgets, or externally hosted fonts or scripts, and we do not build profiles of visitors.</p>

      <h2 id="how-we-use">How we use information</h2>
      <ul>
        <li>To respond to your request or message, and to evaluate and provide early access to ${site.name}.</li>
        <li>To send you occasional product updates — <strong>only if you opted in</strong>. You can opt out at any time.</li>
        <li>To consider your application if you contacted us about a role.</li>
        <li>To operate, maintain and secure the website, including preventing spam and abuse (for example, by briefly rate-limiting form submissions from the same network address).</li>
        <li>To comply with legal obligations and to establish, exercise or defend legal claims.</li>
      </ul>
      <p>We do not sell or rent your personal information, and we do not use it for automated decision-making that has legal or similarly significant effects on you.</p>

      <h2 id="legal-bases">Legal bases</h2>
      <p>Where data protection laws such as the GDPR or UK GDPR apply, we rely on the following legal bases: our legitimate interests in responding to inquiries, running our business and keeping the website secure; steps you ask us to take before entering into a contract; your consent, for product updates (which you can withdraw at any time); and compliance with legal obligations.</p>

      <h2 id="sharing">How we share information</h2>
      <p>We share personal information only as needed to run this website and respond to you:</p>
      <ul>
        <li><strong>Service providers.</strong> The website, its form submissions, logs and telemetry are hosted on Microsoft Azure, which processes this information on our behalf under contractual confidentiality and data-protection obligations.</li>
        <li><strong>Legal requirements.</strong> We may disclose information if required by law or to protect the rights, property or safety of ${org}, our users or others.</li>
        <li><strong>Business transfers.</strong> If ${org} is involved in a merger, acquisition or sale of assets, information may be transferred as part of that transaction, subject to this policy.</li>
      </ul>

      <h2 id="transfers">International transfers</h2>
      <p>Your information may be stored and processed in countries other than the one where you live. Where required, we rely on appropriate safeguards — such as standard contractual clauses — for those transfers.</p>

      <h2 id="retention">How long we keep information</h2>
      <p>We keep form submissions for up to 24 months after our last interaction with you, unless you ask us to delete them sooner or we have an ongoing business relationship that requires us to keep them longer. Server logs and operational telemetry are kept for a limited period, typically no longer than 90 days, according to the retention settings of our hosting platform. When information is no longer needed, we delete or anonymise it.</p>

      <h2 id="security">Security</h2>
      <p>The website is served only over encrypted HTTPS connections, and submitted information is encrypted at rest in Microsoft Azure. Access to submissions is limited to authorised personnel who need it to respond to you. No method of transmission or storage is completely secure, but we work to protect your information and review our safeguards regularly.</p>

      <h2 id="your-rights">Your rights and choices</h2>
      <p>Depending on where you live, you may have the right to access, correct or delete the personal information we hold about you; to object to or restrict certain processing; to receive a copy of your information in a portable format; and to withdraw consent at any time. To make a request, <a href="/contact?topic=other">contact us</a> and tell us what you would like us to do. We may need to verify your identity before acting on your request.</p>
      <p>To stop receiving product updates, use the unsubscribe link in any update email or <a href="/contact?topic=other">let us know</a>. If you believe we have not handled your information properly, you also have the right to complain to your local data protection authority.</p>

      <h2 id="children">Children</h2>
      <p>This website is intended for professional audiences and is not directed to children under 16. We do not knowingly collect personal information from children. If you believe a child has provided us with personal information, please contact us and we will delete it.</p>

      <h2 id="changes">Changes to this policy</h2>
      <p>We may update this policy from time to time. When we do, we will change the effective date at the top of this page, and if the changes are significant we will provide additional notice where appropriate.</p>

      <h2 id="contact">Contact us</h2>
      <p>Questions about this policy or how we handle your information? <a href="/contact?topic=other">Contact us</a> and we will get back to you.</p>
    </div>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
