import { brandName } from "@/lib/brand";
import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/brand";

export default function Home() {
  return (
    <div className="public-page">
      <header className="public-header">
        <Brand />
        <nav aria-label="Public navigation">
          <Link href="#how-it-works">How it works</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/help">Help</Link>
        </nav>
        <Link className="button ghost small" href="/sign-in">Sign in</Link>
      </header>
      <main>
        <section className="hero">
          <Image className="hero-image" src="/secure-home-hero.png" alt="Contemporary Jamaican apartment building at dusk" fill priority sizes="(max-width: 1220px) 100vw, 1220px" />
          <div className="hero-overlay" />
          <div className="hero-content">
            <p className="eyebrow">Private rental verification</p>
            <h1>Check rental affordability while protecting tenant privacy.</h1>
            <p className="hero-copy">Secure Home Rental helps tenants verify their rental eligibility and helps landlords assess applications while keeping tenants’ sensitive financial and personal information private.</p>
            <p className="hero-copy">Our review team checks the tenant’s information and gives the landlord an affordability result for the property. This helps the landlord determine whether the tenant can afford the rent without accessing the tenant’s personal information.</p>
            <div className="hero-actions">
              <Link className="button primary" href="/sign-up?persona=landlord">I&apos;m a landlord</Link>
              <Link className="button ghost" href="/sign-up?persona=tenant&next=/tenant">I&apos;m a tenant</Link>
            </div>
            <p className="helper"><strong>Invited by a landlord?</strong> Open the link in your invitation email to start verification. Use the same email address that received the invitation. No invitation? Sign up as a tenant to start your own verification, free during testing.</p>
            <p className="helper">Landlords see the application’s progress and final affordability result for their property. Your exact income, bank details, personal documents, and reference contacts stay with authorized reviewers.</p>
          </div>
        </section>
        <section id="how-it-works" className="public-section split-intro">
          <div><p className="eyebrow">How it works</p><h2>Clear for landlords. Private for tenants.</h2></div>
          <div className="steps">
            <article><span>01</span><h3>Start an application</h3><p>Landlords can add a property and invite a tenant. Tenants can also start their own verification for a property and proposed rent, free during testing.</p></article>
            <article><span>02</span><h3>Review privately</h3><p>The tenant gives consent and submits documents to the review team.</p></article>
            <article><span>03</span><h3>Receive an affordability result</h3><p>Follow the application and see whether the tenant meets the affordability requirement for that property, does not meet it, or could not be verified.</p></article>
          </div>
        </section>
        <section className="public-section" aria-labelledby="homepage-faq-heading">
          <p className="eyebrow">Tenant guidance</p>
          <h2 id="homepage-faq-heading">Starting your application</h2>
          <div className="faq-grid">
            <article><h3>How do I start as a tenant?</h3><p>Open the link in the invitation email sent by your landlord. Sign in or create an account using the email address that received the invitation, then review the request and give consent. You can also sign up and start your own verification without an invitation.</p><Link href="/tenant">View my tenant applications →</Link></article>
            <article><h3>Can I start without an invitation?</h3><p>Yes. Sign up as a tenant, verify your email, and start a free verification from your tenant workspace. Enter the property and proposed monthly rent you want reviewed. An invitation is only needed to join a request already created by a landlord.</p></article>
          </div>
        </section>
      </main>
      <footer className="public-footer">{brandName} · Jamaica · <Link href="/privacy">Privacy</Link> · <Link href="/help">Help</Link></footer>
    </div>
  );
}
