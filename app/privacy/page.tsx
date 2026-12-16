import { Brand } from "@/components/brand";
import { PageNavigation } from "@/components/page-navigation";

export default function Page() {
  return (
    <main className="content-page privacy-page">
      <PageNavigation />

      <header className="privacy-intro">
        <Brand />
        <h1>Your documents stay private.</h1>
        <p className="lead">
          A landlord sees the progress and final outcome for their property. They
          cannot access your identity documents, bank statements, reference
          contacts, or internal review notes.
        </p>
      </header>

      <section className="privacy-section" aria-labelledby="before-submitting">
        <h2 id="before-submitting">Before submitting</h2>
        <p>
          Review the named property, proposed rent, and consent request. You can
          start your own verification without an invitation. For a landlord
          invitation, use the email address that received it to access that
          application.
        </p>
      </section>

      <section className="privacy-section" aria-labelledby="access-withdrawal">
        <h2 id="access-withdrawal">Access and withdrawal</h2>
        <p>
          Authorized reviewers can access submitted documents. Document access is
          recorded. You can withdraw an active application from your submission
          page.
        </p>
      </section>

      <section className="privacy-section privacy-sharing" aria-labelledby="sharing-result">
        <h2 id="sharing-result">Sharing your result</h2>
        <p>
          You can choose to create a seven-day sharing link after your review is
          complete. Anyone with the link can see your name, property address,
          proposed rent, final result, and publication date without signing in.
        </p>
        <p>
          Private documents, financial details, reference contacts, and reviewer
          notes are excluded. Creating a new link replaces the old one, and you can
          revoke access from your application.
        </p>
      </section>

      <section className="privacy-section" aria-labelledby="privacy-questions">
        <h2 id="privacy-questions">Questions</h2>
        <p>
          Contact the person who invited you if the property or request is
          unfamiliar. Do not send private documents by email.
        </p>
      </section>
    </main>
  );
}
