// Archived visual reference. This file is not an application route.
"use client";

import { FormEvent, ReactNode, useState } from "react";

type Status =
  | "Awaiting tenant"
  | "Under review"
  | "More information required"
  | "Complete";
type Result =
  | "Meets the affordability requirement for this property."
  | "Does not meet the affordability requirement for this property."
  | "Unable to verify";
type AdminTab =
  | "overview"
  | "documents"
  | "employer"
  | "landlord"
  | "affordability"
  | "request"
  | "decision"
  | "audit";

type Property = {
  id: string;
  name: string;
  address: string;
  monthlyRent: string;
  units: string;
};

type VerificationRequest = {
  id: string;
  tenant: string;
  property: string;
  propertyId: string;
  rent: string;
  invited: string;
  status?: Status;
};

type Invitation = Omit<VerificationRequest, "id" | "invited" | "status">;

const initialProperties: Property[] = [
  {
    id: "barbican-apt-4",
    name: "Barbican 2-bed · Apt 4",
    address: "14 Barbican Rd, Apt 4, Kingston 6",
    monthlyRent: "145000",
    units: "1 unit",
  },
  {
    id: "molynes-8",
    name: "Molynes Avenue · Unit 8",
    address: "8 Molynes Ave, Kingston 10",
    monthlyRent: "95000",
    units: "1 unit",
  },
  {
    id: "winchester-12",
    name: "Winchester Estate · Townhouse 12",
    address: "Winchester Estate, Mandeville",
    monthlyRent: "120000",
    units: "1 unit",
  },
];

const initialRequestRows: VerificationRequest[] = [
  {
    id: "SHR-2417",
    tenant: "Andre Whyte",
    property: "14 Barbican Rd, Apt 4, Kingston 6",
    propertyId: "barbican-apt-4",
    rent: "JMD $145,000 / month",
    invited: "Invited 2 days ago",
  },
  {
    id: "SHR-2411",
    tenant: "Keisha Palmer",
    property: "8 Molynes Ave, Kingston 10",
    propertyId: "molynes-8",
    rent: "JMD $95,000 / month",
    invited: "Submitted yesterday",
    status: "Under review" as Status,
  },
  {
    id: "SHR-2406",
    tenant: "Omar Reid",
    property: "Winchester Estate, Mandeville",
    propertyId: "winchester-12",
    rent: "JMD $120,000 / month",
    invited: "Completed 8 Jul",
    status: "Complete" as Status,
  },
];

function statusClass(status: Status) {
  if (status === "Complete") return "status complete";
  if (status === "More information required") return "status needs";
  if (status === "Under review") return "status review";
  return "status awaiting";
}

function LocalActionButton({
  label,
  completeLabel = "Saved",
  className = "button primary",
  onComplete,
}: {
  label: string;
  completeLabel?: string;
  className?: string;
  onComplete?: () => void;
}) {
  const [complete, setComplete] = useState(false);
  return (
    <button
      className={className}
      type="button"
      onClick={() => {
        onComplete?.();
        setComplete(true);
      }}
    >
      {complete ? completeLabel : label}
    </button>
  );
}

function BrandLockup({ role }: { role?: string }) {
  return (
    <span className="brand-lockup">
      <img src="/secure-home-logo-mark.png" alt="" aria-hidden="true" />
      <span>SecureHomeRental</span>
      {role && <em>· {role}</em>}
    </span>
  );
}

function PublicHeader({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <header className="public-header">
      <button className="wordmark" type="button" onClick={() => onNavigate("landing")}><BrandLockup /></button>
      <nav aria-label="Public navigation">
        <button type="button" onClick={() => onNavigate("how-it-works")}>How it works</button>
        <button type="button" onClick={() => onNavigate("privacy")}>Privacy & security</button>
        <button type="button" onClick={() => onNavigate("support")}>Help</button>
      </nav>
      <button className="button ghost small" type="button" onClick={() => onNavigate("sign-in")}>Sign in</button>
    </header>
  );
}

function AppHeader({ role, current, onNavigate }: { role: "Landlord" | "Admin"; current: string; onNavigate: (view: string) => void }) {
  const items = role === "Landlord"
    ? [["Overview", "landlord-dashboard"], ["Properties", "landlord-properties"], ["Verification requests", "landlord-requests"], ["Help", "support"]]
    : [["Work queue", "admin-queue"], ["Cases", "admin-case"], ["Retention", "admin-retention"], ["Audit activity", "admin-case"]];

  return (
    <header className="app-header">
      <button className="wordmark inverse" type="button" onClick={() => onNavigate(role === "Landlord" ? "landlord-dashboard" : "admin-queue")}>
        <BrandLockup role={role} />
      </button>
      <nav aria-label={`${role} navigation`}>
        {items.map(([label, view]) => (
          <button
            key={label}
            type="button"
            className={current === view ? "nav-active" : ""}
            onClick={() => onNavigate(view)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="user-chip">{role === "Admin" ? "R. Salmon · Reviewer" : "Marcia Grant Properties"}</div>
    </header>
  );
}

function PublicLanding({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <div className="public-page">
      <PublicHeader onNavigate={onNavigate} />
      <main>
        <section className="hero">
          <img className="hero-image" src="/secure-home-hero.png" alt="Contemporary Jamaican apartment building at dusk" />
          <div className="hero-overlay" />
          <div className="hero-content">
            <p className="eyebrow">Private rental verification</p>
            <h1>Verify rental applicants without exchanging private documents.</h1>
            <p className="hero-copy">SecureHomeRental is the privacy buffer between a tenant’s sensitive information and a landlord’s property decision.</p>
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => onNavigate("sign-in")}>I&apos;m a landlord</button>
              <button className="button ghost" type="button" onClick={() => onNavigate("tenant-invitation")}>I received an invitation</button>
            </div>
            <p className="helper">Landlords receive a property-specific result. They never receive a tenant&apos;s source documents, exact income, or bank details.</p>
          </div>
        </section>

        <section className="public-section split-intro">
          <div>
            <p className="eyebrow">How it works</p>
            <h2>Clear for landlords. Private for tenants.</h2>
          </div>
          <div className="steps">
            <article><span>01</span><h3>Request</h3><p>A landlord starts a verification for a specific property and monthly rent.</p></article>
            <article><span>02</span><h3>Review privately</h3><p>The tenant gives consent and submits documents directly to the review team.</p></article>
            <article><span>03</span><h3>Receive a limited result</h3><p>The landlord sees the outcome for that property, not the evidence behind it.</p></article>
          </div>
        </section>

        <section className="public-section trust-grid">
          <article><p className="eyebrow">For tenants</p><h3>You stay in control.</h3><p>See what is requested, who can access it, and what the landlord is allowed to receive before you continue.</p></article>
          <article><p className="eyebrow">For landlords</p><h3>Get a clear decision signal.</h3><p>Track requests and receive a property-specific verification result without collecting sensitive files yourself.</p></article>
          <article><p className="eyebrow">For everyone</p><h3>Built around a privacy boundary.</h3><p>Administrator access is logged. Documents are restricted to the internal review workspace and follow the published retention policy.</p></article>
        </section>
      </main>
      <footer className="public-footer">SecureHomeRental · Jamaica · <button type="button" onClick={() => onNavigate("privacy")}>Privacy & security</button> · <button type="button" onClick={() => onNavigate("support")}>Help</button></footer>
    </div>
  );
}

function HowItWorks({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <div className="public-page">
      <PublicHeader onNavigate={onNavigate} />
      <main className="content-page">
        <p className="eyebrow">How it works</p>
        <h1>One private process. Two clear experiences.</h1>
        <p className="lead">The service evaluates a rental application while keeping source documents within the secure review process.</p>
        <div className="process-list">
          <article><span>1</span><div><h2>The landlord starts a request</h2><p>The request identifies the property, proposed rent and applicant. An expiring invitation is sent to the tenant.</p></div></article>
          <article><span>2</span><div><h2>The tenant reviews consent and submits privately</h2><p>The tenant sees what will be collected, authorizes the review, and uploads only the documents required for the case.</p></div></article>
          <article><span>3</span><div><h2>Our review team verifies the information</h2><p>Authorized administrators conduct the review and record their work inside a logged case workspace.</p></div></article>
          <article><span>4</span><div><h2>The landlord receives a limited outcome</h2><p>The result applies to the named property and does not include documents, bank balances, exact income or internal notes.</p></div></article>
        </div>
      </main>
    </div>
  );
}

function PrivacyPage({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <div className="public-page">
      <PublicHeader onNavigate={onNavigate} />
      <main className="content-page">
        <p className="eyebrow">Privacy & security</p>
        <h1>Private information stays inside the review process.</h1>
        <p className="lead">The platform is designed so a landlord can receive a useful rental verification result without accessing a tenant&apos;s personal files.</p>
        <div className="privacy-table">
          <div className="privacy-head"><span>What the tenant provides</span><span>Who can view it</span><span>What the landlord receives</span></div>
          <div><strong>Identity and employment evidence</strong><span>Authorized review team</span><span>Never the source document</span></div>
          <div><strong>Bank statement information</strong><span>Authorized review team</span><span>Never balances or transaction details</span></div>
          <div><strong>Employer and previous landlord contacts</strong><span>Authorized review team</span><span>Never contact details or call notes</span></div>
          <div><strong>Final review result</strong><span>Tenant and landlord</span><span>Property-specific outcome only</span></div>
        </div>
        <div className="notice"><strong>Your rights matter.</strong> A tenant can ask questions, request correction, withdraw an active request, or contact the privacy team for help.</div>
      </main>
    </div>
  );
}

function SupportPage({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <div className="public-page">
      <PublicHeader onNavigate={onNavigate} />
      <main className="content-page support-page">
        <p className="eyebrow">Help & contact</p>
        <h1>How can we help?</h1>
        <div className="faq-grid">
          <article><h2>I received an invitation</h2><p>Use the secure link in your invitation. If it has expired or you do not recognize the request, contact support before sharing anything.</p><button className="text-button" type="button" onClick={() => onNavigate("tenant-invitation")}>Open invitation demo →</button></article>
          <article><h2>I&apos;m a landlord</h2><p>Start a request only for a genuine rental application. You will receive status updates and a limited final result.</p><button className="text-button" type="button" onClick={() => onNavigate("sign-in")}>Landlord sign-in →</button></article>
          <article><h2>I have a privacy question</h2><p>For questions about your information, consent or an active request, contact the privacy team with your request reference.</p><a href="mailto:privacy@securehomerental.com">privacy@securehomerental.com</a></article>
          <article><h2>I need technical help</h2><p>Do not email documents. Use the support channel to request secure help with uploads or access.</p><a href="mailto:help@securehomerental.com">help@securehomerental.com</a></article>
        </div>
      </main>
    </div>
  );
}

function SignIn({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [email, setEmail] = useState("marcia@grantproperties.com");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onNavigate(email.toLowerCase().endsWith("@securehomerental.com") ? "admin-queue" : "landlord-dashboard");
  };
  return (
    <div className="auth-page">
      <button className="wordmark auth-wordmark" type="button" onClick={() => onNavigate("landing")}><BrandLockup /></button>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">Secure sign in</p>
        <h1>Sign in</h1>
        <p>Use the email associated with your approved SecureHomeRental account.</p>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" defaultValue="SecureDemo" /></label>
        <button className="button primary full" type="submit">Sign in</button>
        <button className="text-button centered" type="button" onClick={() => onNavigate("support")}>Need help signing in?</button>
      </form>
    </div>
  );
}

function LandlordDashboard({
  properties,
  requests,
  onNavigate,
  onOpenRequest,
  onStartInvitation,
}: {
  properties: Property[];
  requests: VerificationRequest[];
  onNavigate: (view: string) => void;
  onOpenRequest: (id: string) => void;
  onStartInvitation: (propertyId?: string) => void;
}) {
  const activeCount = requests.filter((request) => request.status !== "Complete").length;
  const awaitingCount = requests.filter((request) => (request.status ?? "Awaiting tenant") === "Awaiting tenant").length;
  const reviewCount = requests.filter((request) => request.status === "Under review").length;
  const completedCount = requests.filter((request) => request.status === "Complete").length;
  return (
    <div className="app-shell">
      <AppHeader role="Landlord" current="landlord-dashboard" onNavigate={onNavigate} />
      <main className="dashboard-content">
        <div className="page-title-row">
          <div><p className="eyebrow">Landlord workspace</p><h1>Overview</h1></div>
          <button className="button primary" type="button" onClick={() => onStartInvitation()}>Send tenant invite</button>
        </div>
        <section className="metric-grid">
          <article><strong>{properties.length}</strong><span>Properties</span></article><article><strong>{activeCount}</strong><span>Active requests</span></article><article><strong>{awaitingCount + reviewCount}</strong><span>In progress</span></article><article><strong>{completedCount}</strong><span>Completed</span></article>
        </section>
        <section className="portfolio-section">
          <div className="section-row"><div><p className="eyebrow">Property portfolio</p><h2>Your properties</h2></div><button className="text-button" type="button" onClick={() => onNavigate("landlord-properties")}>Manage properties →</button></div>
          <div className="property-overview-grid">
            {properties.map((property) => {
              const openRequests = requests.filter((request) => request.propertyId === property.id && request.status !== "Complete").length;
              return <article className="property-overview-card" key={property.id}><div><p className="eyebrow">{property.units}</p><h3>{property.name}</h3><p>{property.address}</p><strong>JMD ${Number(property.monthlyRent).toLocaleString()} <small>/ month</small></strong></div><div className="property-card-footer"><span>{openRequests} active {openRequests === 1 ? "request" : "requests"}</span><button className="text-button" type="button" onClick={() => onStartInvitation(property.id)}>Send invite →</button></div></article>;
            })}
          </div>
        </section>
        <section className="request-section">
          <div className="section-row"><div><p className="eyebrow">Verification requests</p><h2>Current requests</h2></div><button className="text-button" type="button" onClick={() => onNavigate("support")}>Need support? →</button></div>
          <div className="request-table" role="table" aria-label="Verification requests">
            <div className="table-head" role="row"><span>Applicant</span><span>Property · rent</span><span>Status</span><span>Last update</span><span /></div>
            {requests.slice(0, 4).map((row) => (
              <button className="request-row" role="row" type="button" key={row.id} onClick={() => onOpenRequest(row.id)}>
                <span><b>{row.tenant}</b><small>{row.id}</small></span><span>{row.property}<small>{row.rent}</small></span><span><i className={statusClass(row.status ?? "Awaiting tenant")}>{row.status ?? "Awaiting tenant"}</i></span><span className="muted">{row.invited}</span><span className="row-arrow">→</span>
              </button>
            ))}
          </div>
        </section>
        <p className="privacy-footnote">The review is private. You can follow progress and receive the result for this property, but you will never receive the tenant&apos;s documents, figures, contacts or review notes.</p>
      </main>
    </div>
  );
}

function LandlordRequests({
  properties,
  requests,
  onNavigate,
  onOpenRequest,
  onStartInvitation,
}: {
  properties: Property[];
  requests: VerificationRequest[];
  onNavigate: (view: string) => void;
  onOpenRequest: (id: string) => void;
  onStartInvitation: (propertyId?: string) => void;
}) {
  const [filter, setFilter] = useState("All requests");
  const [propertyFilter, setPropertyFilter] = useState("all");
  const filteredRows = requests.filter((row) => {
    const matchesStatus = filter === "All requests" || (row.status ?? "Awaiting tenant") === (filter === "Completed" ? "Complete" : filter);
    return matchesStatus && (propertyFilter === "all" || row.propertyId === propertyFilter);
  });
  return (
    <div className="app-shell">
      <AppHeader role="Landlord" current="landlord-requests" onNavigate={onNavigate} />
      <main className="dashboard-content">
        <div className="page-title-row">
          <div><p className="eyebrow">Landlord workspace</p><h1>Verification requests</h1></div>
          <button className="button primary" type="button" onClick={() => onStartInvitation()}>Send tenant invite</button>
        </div>
        <div className="request-controls">
          <div className="filter-row" role="group" aria-label="Request filters">
            {["All requests", "Awaiting tenant", "Under review", "Completed"].map((item) => <button className={filter === item ? "selected" : ""} type="button" key={item} onClick={() => setFilter(item)}>{item}</button>)}
          </div>
          <label className="property-filter">Property<select value={propertyFilter} onChange={(event) => setPropertyFilter(event.target.value)}><option value="all">All properties</option>{properties.map((property) => <option value={property.id} key={property.id}>{property.name}</option>)}</select></label>
        </div>
        <div className="request-table request-table-spaced" role="table" aria-label="All verification requests">
          <div className="table-head" role="row"><span>Applicant</span><span>Property · rent</span><span>Status</span><span>Last update</span><span /></div>
          {filteredRows.map((row) => <button className="request-row" role="row" type="button" key={row.id} onClick={() => onOpenRequest(row.id)}><span><b>{row.tenant}</b><small>{row.id}</small></span><span>{row.property}<small>{row.rent}</small></span><span><i className={statusClass(row.status ?? "Awaiting tenant")}>{row.status ?? "Awaiting tenant"}</i></span><span className="muted">{row.invited}</span><span className="row-arrow">→</span></button>)}
        </div>
      </main>
    </div>
  );
}

function LandlordProperties({
  properties,
  requests,
  onNavigate,
  onStartInvitation,
}: {
  properties: Property[];
  requests: VerificationRequest[];
  onNavigate: (view: string) => void;
  onStartInvitation: (propertyId: string) => void;
}) {
  return <div className="app-shell"><AppHeader role="Landlord" current="landlord-properties" onNavigate={onNavigate} /><main className="dashboard-content"><div className="page-title-row"><div><p className="eyebrow">Landlord workspace</p><h1>Properties</h1><p className="page-subtitle">Add and organize the rental properties you manage. Every tenant invitation is tied to one property.</p></div><button className="button primary" type="button" onClick={() => onNavigate("landlord-add-property")}>Add property</button></div><section className="property-list" aria-label="Your properties">{properties.map((property) => { const propertyRequests = requests.filter((request) => request.propertyId === property.id); const activeRequests = propertyRequests.filter((request) => request.status !== "Complete").length; return <article className="property-list-card" key={property.id}><div className="property-list-main"><p className="eyebrow">{property.units}</p><h2>{property.name}</h2><p>{property.address}</p><strong>JMD ${Number(property.monthlyRent).toLocaleString()} <small>standard monthly rent</small></strong></div><div className="property-list-stats"><span><b>{activeRequests}</b> active invitations</span><span><b>{propertyRequests.length}</b> total requests</span></div><div className="property-list-actions"><button className="button ghost" type="button" onClick={() => onStartInvitation(property.id)}>Send tenant invite</button><button className="text-button" type="button" onClick={() => onNavigate("landlord-requests")}>View requests →</button></div></article>; })}</section></main></div>;
}

function AddProperty({ onNavigate, onSubmit }: { onNavigate: (view: string) => void; onSubmit: (property: Omit<Property, "id">) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSubmit({
      name: String(data.get("name") ?? "New property"),
      address: String(data.get("address") ?? ""),
      monthlyRent: String(data.get("monthlyRent") ?? "0"),
      units: String(data.get("units") ?? "1 unit"),
    });
  };
  return <div className="app-shell"><AppHeader role="Landlord" current="landlord-properties" onNavigate={onNavigate} /><main className="form-page"><button className="back-button" type="button" onClick={() => onNavigate("landlord-properties")}>← Properties</button><div className="form-heading"><p className="eyebrow">Property portfolio</p><h1>Add a property</h1><p>Save the property once, then choose it whenever you send a tenant verification invite.</p></div><form onSubmit={submit} className="form-card"><div className="form-section"><p className="eyebrow">Property details</p><label>Property name or reference<input name="name" placeholder="e.g. Liguanea 2-bed · Unit 3" required /></label><label>Full address<input name="address" placeholder="Street, unit, parish" required /></label><label>Standard monthly rent (JMD)<input name="monthlyRent" inputMode="numeric" placeholder="e.g. 175000" required /></label><label>Units managed<select name="units" defaultValue="1 unit"><option>1 unit</option><option>2–5 units</option><option>6–20 units</option><option>21+ units</option></select></label></div><div className="form-note">A property record helps keep each invite and final verification result attached to the correct rental unit. Tenant documents remain private.</div><button className="button primary" type="submit">Save property</button></form></main></div>;
}

function NewRequest({ properties, initialPropertyId, onNavigate, onSubmit }: { properties: Property[]; initialPropertyId: string; onNavigate: (view: string) => void; onSubmit: (invitation: Invitation) => void }) {
  const [propertyId, setPropertyId] = useState(initialPropertyId || properties[0]?.id || "");
  const selectedProperty = properties.find((property) => property.id === propertyId) ?? properties[0];
  const [rent, setRent] = useState(selectedProperty?.monthlyRent ?? "");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProperty) return;
    const data = new FormData(event.currentTarget);
    onSubmit({
      tenant: String(data.get("tenant") ?? "Tenant"),
      property: selectedProperty.address,
      propertyId: selectedProperty.id,
      rent: `JMD $${Number(rent).toLocaleString()} / month`,
    });
  };
  return (
    <div className="app-shell">
      <AppHeader role="Landlord" current="landlord-new" onNavigate={onNavigate} />
      <main className="form-page">
        <button className="back-button" type="button" onClick={() => onNavigate("landlord-properties")}>← Properties</button>
        <div className="form-heading"><p className="eyebrow">New verification request</p><h1>Invite a tenant for a selected property.</h1><p>Choose a property from your portfolio, then enter only what is needed to create the secure request.</p></div>
        <form onSubmit={submit} className="form-card">
          <div className="form-section"><p className="eyebrow">Property</p><label>Choose a saved property<select value={propertyId} onChange={(event) => { const next = properties.find((property) => property.id === event.target.value); setPropertyId(event.target.value); setRent(next?.monthlyRent ?? ""); }}>{properties.map((property) => <option value={property.id} key={property.id}>{property.name}</option>)}</select></label><div className="property-context"><b>{selectedProperty?.address}</b><span>{selectedProperty?.units} · saved in your portfolio</span></div><label>Proposed monthly rent (JMD)<input value={rent} onChange={(event) => setRent(event.target.value)} inputMode="numeric" required /></label></div>
          <div className="form-section"><p className="eyebrow">Tenant</p><label>Full name<input name="tenant" defaultValue="Andre Whyte" required /></label><label>Email address<input name="email" type="email" defaultValue="andre.whyte@email.com" required /></label><label>Invitation expiry<select name="expiry" defaultValue="7"><option value="7">7 days</option><option value="5">5 days</option><option value="10">10 days</option></select></label></div>
          <div className="confirmation-check"><input id="purpose" type="checkbox" required /><label htmlFor="purpose">I confirm this request relates to an active rental application for the property above.</label></div>
          <div className="form-note">The tenant will see the property, proposed rent, who requested the verification, what information is requested, and exactly what you will be allowed to receive.</div>
          <button className="button primary" type="submit">Review and send invitation</button>
        </form>
      </main>
    </div>
  );
}

function RequestConfirmation({ request, onNavigate }: { request: VerificationRequest; onNavigate: (view: string) => void }) {
  return (
    <div className="app-shell"><AppHeader role="Landlord" current="landlord-dashboard" onNavigate={onNavigate} />
      <main className="confirmation-page"><div className="confirmation-mark">✓</div><p className="eyebrow">Invitation sent</p><h1>{request.tenant} has been invited.</h1><p>The secure invitation is tied to the selected property and expires after the period you chose.</p><div className="confirmation-details"><span>Property</span><b>{request.property}</b><span>Rent evaluated</span><b>{request.rent}</b><span>Request reference</span><b>{request.id}</b></div><div className="confirmation-actions"><button className="button primary" type="button" onClick={() => onNavigate("landlord-detail")}>View request</button><button className="button ghost" type="button" onClick={() => onNavigate("landlord-dashboard")}>Back to overview</button></div></main>
    </div>
  );
}

function LandlordDetail({ request, result, onNavigate }: { request: VerificationRequest; result: Result; onNavigate: (view: string) => void }) {
  const status = request.status ?? "Awaiting tenant";
  const completed = status === "Complete";
  return (
    <div className="app-shell"><AppHeader role="Landlord" current="landlord-dashboard" onNavigate={onNavigate} />
      <main className="detail-page"><button className="back-button" type="button" onClick={() => onNavigate("landlord-requests")}>← All requests</button>
        <div className="detail-header"><div><p className="eyebrow">{request.id}</p><h1>{request.tenant} — {request.property}</h1><p>{request.property} · {request.rent}</p></div><i className={statusClass(status)}>{status}</i></div>
        {completed ? <LandlordResult request={request} result={result} onNavigate={onNavigate} /> : <>
          <section className="progress-card"><p className="eyebrow">Request progress</p><div className="timeline"><div className="done"><b>Invitation sent</b><span>{request.invited}</span></div>{status !== "Awaiting tenant" && <div className="done"><b>Submission received</b><span>Received</span></div>}<div className={status === "Under review" || status === "More information required" ? "current" : "pending"}><b>{status === "More information required" ? "More information requested" : status === "Awaiting tenant" ? "Awaiting tenant response" : "Under review"}</b><span>{status === "More information required" ? "Today" : "—"}</span></div><div className="pending"><b>Verification complete</b><span>—</span></div></div></section>
          <section className="detail-notice"><strong>What you can see</strong><p>Progress for this property and the final verification outcome. The tenant&apos;s documents, figures, employer/reference contacts and review notes remain private.</p></section>
          <div className="detail-actions"><button className="button ghost" type="button" onClick={() => onNavigate("support")}>Contact support</button><button className="button danger" type="button" onClick={() => onNavigate("landlord-dashboard")}>Cancel request</button></div>
        </>}
      </main>
    </div>
  );
}

function LandlordResult({ request, result, onNavigate }: { request: VerificationRequest; result: Result; onNavigate: (view: string) => void }) {
  const kind = result.startsWith("Meets") ? "result-card positive" : result === "Unable to verify" ? "result-card neutral" : "result-card negative";
  return <section className={kind}><p className="eyebrow">Verification complete</p><h2>{result}</h2><div className="result-details"><span>Property</span><b>{request.property}</b><span>Rent evaluated</span><b>{request.rent}</b><span>Valid through</span><b>13 October 2026</b><span>Reference</span><b>{request.id}-R1</b></div><p className="result-disclaimer">This is a property-specific verification result. It does not guarantee future tenancy performance and does not include the tenant&apos;s source documents or financial figures.</p><button className="button ghost" type="button" onClick={() => onNavigate("landlord-requests")}>Back to requests</button></section>;
}

function TenantFrame({ children, step, onNavigate }: { children: ReactNode; step: number; onNavigate: (view: string) => void }) {
  const labels = ["Invitation", "Consent", "Details", "References", "Documents", "Review", "Submitted"];
  return <div className="tenant-page"><header className="tenant-header"><button className="wordmark inverse" type="button" onClick={() => onNavigate("landing")}><BrandLockup /></button><span>Request SHR-2417</span></header><main><div className="tenant-progress" aria-label="Verification progress">{labels.map((label, index) => <div className={index < step ? "done" : index === step ? "active" : ""} key={label}><i>{index < step ? "✓" : index + 1}</i><span>{label}</span></div>)}</div>{children}</main></div>;
}

function TenantInvitation({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={0} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Secure invitation</p><h1>Marcia Grant Properties has asked you to verify your rental application.</h1><p className="tenant-lede">Before you share anything, you can see what this request is for and what the landlord will be allowed to receive.</p><div className="request-summary"><span>Property</span><b>14 Barbican Rd, Apt 4, Kingston 6</b><span>Proposed rent</span><b>JMD $145,000 / month</b><span>Invitation expires</span><b>24 July 2026</b></div><div className="tenant-privacy"><strong>What Marcia Grant Properties will see</strong><p>Only a property-specific verification outcome. They will not see your documents, exact income, bank details, reference contact details or internal review notes.</p></div><button className="button primary full" type="button" onClick={() => onNavigate("tenant-consent")}>Review privacy and continue</button><div className="tenant-links"><button type="button" onClick={() => onNavigate("tenant-unrecognized")}>I don&apos;t recognize this request</button><button type="button" onClick={() => onNavigate("support")}>Get help</button></div></section></TenantFrame>;
}

function TenantConsent({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [checks, setChecks] = useState([false, false, false]);
  const allChecked = checks.every(Boolean);
  return <TenantFrame step={1} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Before you share anything</p><h1>Review your privacy choices.</h1><p className="tenant-lede">We need your specific authorization before we collect documents or contact the references you provide.</p><div className="consent-list">{["I understand the review team will access my submitted documents to assess this rental request.", "I authorize SecureHomeRental to contact the employer and previous landlord references I provide for this request.", "I understand Marcia Grant Properties will receive only the final property-specific result, not my documents or financial details."].map((text, index) => <label key={text}><input type="checkbox" checked={checks[index]} onChange={() => setChecks((current) => current.map((value, position) => position === index ? !value : value))} /><span>{text}</span></label>)}</div><div className="tenant-privacy small-note"><strong>You can withdraw.</strong><p>Withdrawing stops the active review. The landlord sees only that the request was withdrawn, without a reason.</p></div><button className="button primary full" disabled={!allChecked} type="button" onClick={() => onNavigate("tenant-details")}>Accept and continue</button><button className="text-button centered" type="button" onClick={() => onNavigate("tenant-withdraw")}>Decline or withdraw this request</button></section></TenantFrame>;
}

function TenantDetails({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={2} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Step 2 of 6</p><h1>Your details</h1><p className="tenant-lede">This information helps us identify your submission and contact you securely about this request.</p><div className="stack-form"><label>Legal name<input defaultValue="Andre Whyte" /></label><label>Mobile number<input type="tel" defaultValue="(876) 555-0146" /></label><label>Current address<input defaultValue="22 Old Hope Road, Kingston 6" /></label><label>Employment status<select defaultValue="full"><option value="full">Employed full-time</option><option value="part">Employed part-time</option><option value="self">Self-employed</option></select></label></div><button className="button primary full" type="button" onClick={() => onNavigate("tenant-references")}>Save and continue</button></section></TenantFrame>;
}

function TenantReferences({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={3} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Step 3 of 6</p><h1>References</h1><p className="tenant-lede">Provide official contact details where possible. We will use these only for the authorized verification.</p><div className="subhead">Employer</div><div className="stack-form compact"><label>Company name<input defaultValue="Jamaica Mutual Life" /></label><label>HR or supervisor email<input type="email" defaultValue="hr@jamlife.com" /></label><label>Employment start date<input type="date" defaultValue="2023-04-01" /></label></div><div className="subhead">Previous landlord</div><div className="stack-form compact"><label>Landlord or property manager<input defaultValue="Harbour View Rentals" /></label><label>Contact number<input type="tel" defaultValue="(876) 555-0112" /></label></div><button className="button primary full" type="button" onClick={() => onNavigate("tenant-documents")}>Save and continue</button></section></TenantFrame>;
}

function TenantDocuments({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [uploads, setUploads] = useState<Record<string, string>>({});
  const required = ["Government-issued ID", "Employment or job letter", "Recent bank statement"];
  const ready = required.every((item) => uploads[item]);
  return <TenantFrame step={4} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Step 4 of 6</p><h1>Your documents</h1><p className="tenant-lede">Upload clear copies. Your documents go only to the authorized review team and are not shared with the landlord.</p><div className="upload-list">{required.map((item) => <label className={uploads[item] ? "upload-card uploaded" : "upload-card"} key={item}><input type="file" accept=".pdf,image/*" onChange={(event) => setUploads((current) => ({ ...current, [item]: event.target.files?.[0]?.name ?? "" }))} /><span className="upload-icon">{uploads[item] ? "✓" : "+"}</span><span><b>{item}</b><small>{uploads[item] ? uploads[item] : "PDF, JPG or PNG · maximum 10MB"}</small></span><em>{uploads[item] ? "Replace" : "Upload"}</em></label>)}</div><div className="tenant-privacy small-note"><strong>Check before you upload.</strong><p>Make sure the document is complete and readable. You can replace an item before the final submission.</p></div><button className="button primary full" disabled={!ready} type="button" onClick={() => onNavigate("tenant-review")}>Review my submission</button></section></TenantFrame>;
}

function TenantReview({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={5} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Step 5 of 6</p><h1>Check everything</h1><p className="tenant-lede">Review your submission before it is sent to the review team.</p><div className="review-list"><div><span>Your details</span><b>Andre Whyte · employed full-time</b><button type="button" onClick={() => onNavigate("tenant-details")}>Edit</button></div><div><span>References</span><b>Employer and previous landlord provided</b><button type="button" onClick={() => onNavigate("tenant-references")}>Edit</button></div><div><span>Documents</span><b>3 documents ready</b><button type="button" onClick={() => onNavigate("tenant-documents")}>Edit</button></div><div><span>Consent</span><b>Accepted today</b><button type="button" onClick={() => onNavigate("tenant-consent")}>View</button></div></div><button className="button primary full" type="button" onClick={() => onNavigate("tenant-submitted")}>Submit to the review team</button></section></TenantFrame>;
}

function TenantSubmitted({ needsInfo, onNavigate }: { needsInfo: boolean; onNavigate: (view: string) => void }) {
  if (needsInfo) return <TenantMoreInfo onNavigate={onNavigate} />;
  return <TenantFrame step={6} onNavigate={onNavigate}><section className="tenant-card success-card"><div className="success-mark">✓</div><p className="eyebrow">Submission received</p><h1>Thanks, Andre. Your documents are with our review team.</h1><p className="tenant-lede">We&apos;ll let you know if we need anything else. Marcia Grant Properties can see only that your verification is under review.</p><div className="request-summary"><span>Request</span><b>SHR-2417</b><span>Submitted</span><b>Today, 8:03pm</b><span>What happens next</span><b>Private review in progress</b></div><button className="button ghost full" type="button" onClick={() => onNavigate("tenant-withdraw")}>Withdraw this request</button></section></TenantFrame>;
}

function TenantMoreInfo({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={4} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Action required</p><h1>One document needs to be replaced.</h1><p className="tenant-lede">The photo of pages 2–3 of your bank statement is too blurred to read. Please upload a clearer photo or the PDF from your online banking.</p><div className="request-summary"><span>Requested item</span><b>Bank statement — clearer copy</b><span>Due date</span><b>Wednesday 16 July</b><span>Everything else</span><b>Received</b></div><button className="button primary full" type="button" onClick={() => onNavigate("tenant-documents")}>Replace document</button><button className="text-button centered" type="button" onClick={() => onNavigate("support")}>Need support?</button></section></TenantFrame>;
}

function TenantWithdraw({ onNavigate }: { onNavigate: (view: string) => void }) {
  const [done, setDone] = useState(false);
  if (done) return <TenantFrame step={0} onNavigate={onNavigate}><section className="tenant-card success-card"><div className="success-mark">✓</div><p className="eyebrow">Request withdrawn</p><h1>Your verification has been withdrawn.</h1><p className="tenant-lede">The review has stopped. The landlord sees only that the request was withdrawn, without a reason.</p><button className="button ghost full" type="button" onClick={() => onNavigate("landing")}>Return home</button></section></TenantFrame>;
  return <TenantFrame step={1} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Your choice</p><h1>Withdraw your verification?</h1><p className="tenant-lede">You&apos;re in control. Here&apos;s exactly what withdrawing does.</p><div className="withdraw-list"><p>The review stops immediately and no result is shared with Marcia Grant Properties.</p><p>The landlord sees only that the request was withdrawn — no reason is given.</p><p>Your documents are scheduled for deletion under the retention policy. A record that processing occurred may be retained where required.</p></div><label className="stack-label">Reason <small>Optional — helps us improve</small><textarea rows={3} /></label><button className="button danger full" type="button" onClick={() => setDone(true)}>Withdraw verification</button><button className="button ghost full" type="button" onClick={() => onNavigate("tenant-submitted")}>Keep my verification</button></section></TenantFrame>;
}

function TenantUnrecognized({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <TenantFrame step={0} onNavigate={onNavigate}><section className="tenant-card"><p className="eyebrow">Security check</p><h1>Don&apos;t recognize this request?</h1><p className="tenant-lede">Do not upload documents if you do not recognize Marcia Grant Properties, the property, or the rental application.</p><div className="tenant-privacy"><strong>What to do next</strong><p>Contact our support team with the request ID. We can pause the invitation while we investigate.</p></div><button className="button primary full" type="button" onClick={() => onNavigate("support")}>Contact support</button><button className="button ghost full" type="button" onClick={() => onNavigate("landing")}>Return home</button></section></TenantFrame>;
}

function AdminQueue({ status, onNavigate }: { status: Status; onNavigate: (view: string) => void }) {
  const [activeQueue, setActiveQueue] = useState("New submissions");
  const rows = [{ id: "SHR-2417", tenant: "Andre Whyte", property: "14 Barbican Rd, Kgn 6 · JMD $145,000", stage: status, age: "4 hrs", assigned: "Unassigned", due: "—" }, { id: "SHR-2411", tenant: "Keisha Palmer", property: "8 Molynes Ave, Kgn 10 · JMD $95,000", stage: "Under review" as Status, age: "1 day", assigned: "R. Salmon", due: "—" }, { id: "SHR-2406", tenant: "Omar Reid", property: "Winchester Estate · JMD $120,000", stage: "Awaiting tenant" as Status, age: "3 days", assigned: "T. Facey", due: "—" }, { id: "SHR-2398", tenant: "Shanice Morgan", property: "5 Hope Rd, Kgn 6 · JMD $210,000", stage: "Under review" as Status, age: "2 hrs", assigned: "R. Salmon", due: "—" }];
  const queues = [{ label: "New submissions", count: 3 }, { label: "In review", count: 5 }, { label: "Waiting for tenant", count: 2 }, { label: "Ready for decision", count: 1 }];
  const queueRows = activeQueue === "Waiting for tenant" ? rows.filter((row) => row.stage === "Awaiting tenant") : activeQueue === "In review" ? rows.filter((row) => row.stage === "Under review") : activeQueue === "Ready for decision" ? rows.filter((row) => row.id === "SHR-2417") : rows;
  return <div className="app-shell admin-shell"><AppHeader role="Admin" current="admin-queue" onNavigate={onNavigate} /><main className="dashboard-content"><div className="page-title-row"><div><p className="eyebrow">Reviewer workspace</p><h1>Work queue</h1></div><div className="queue-tabs">{queues.map((queue) => <button className={activeQueue === queue.label ? "active" : ""} type="button" key={queue.label} onClick={() => setActiveQueue(queue.label)}>{queue.label} · {queue.count}</button>)}</div></div><div className="admin-queue-table"><div className="admin-head"><span>Case</span><span>Tenant</span><span>Property · rent</span><span>Stage</span><span>In stage</span><span>Assigned</span><span>Deletion due</span></div>{queueRows.map((row) => <button key={row.id} type="button" className="admin-row" onClick={() => onNavigate("admin-case")}><b>{row.id}</b><strong>{row.tenant}</strong><span>{row.property}</span><i className={statusClass(row.stage)}>{row.stage}</i><span>{row.age}</span><span>{row.assigned}</span><span>{row.due}</span></button>)}</div><p className="privacy-footnote">The queue shows case metadata only. Private documents and financial information are available only inside an authorized case workspace, where access is logged.</p></main></div>;
}

function AdminCase({ adminTab, setAdminTab, status, result, onPublish, onRequestInfo, onNavigate }: { adminTab: AdminTab; setAdminTab: (tab: AdminTab) => void; status: Status; result: Result; onPublish: (result: Result) => void; onRequestInfo: () => void; onNavigate: (view: string) => void }) {
  const [choice, setChoice] = useState<Result>(result);
  const nav = [["overview", "Overview"], ["documents", "Documents"], ["employer", "Employer check"], ["landlord", "Landlord check"], ["affordability", "Affordability"], ["decision", "Decision"], ["audit", "Audit history"]] as [AdminTab, string][];
  return <div className="app-shell admin-shell"><AppHeader role="Admin" current="admin-case" onNavigate={onNavigate} /><div className="private-banner">Case SHR-2417 contains private tenant data. Your access to documents and worksheets in this case is logged.</div><main className="case-shell"><aside className="case-nav"><div className="case-id"><span>Case</span><b>SHR-2417</b><small>Andre Whyte</small></div>{nav.map(([key, label]) => <button className={adminTab === key ? "active" : ""} key={key} type="button" onClick={() => setAdminTab(key)}>{label}{key === "documents" && <em>3</em>}{key === "employer" && <em>·</em>}</button>)}<small className="case-completion">2 of 6 review sections complete</small></aside><section className="case-main">{adminTab === "overview" && <AdminOverview status={status} />} {adminTab === "documents" && <DocumentReview onRequest={() => { setAdminTab("request"); }} />} {adminTab === "employer" && <VerificationWorksheet title="Employer verification" />} {adminTab === "landlord" && <VerificationWorksheet title="Previous landlord check" />} {adminTab === "affordability" && <AffordabilityPanel />} {adminTab === "request" && <RequestInfoPanel onSend={onRequestInfo} />} {adminTab === "decision" && <DecisionPanel choice={choice} setChoice={setChoice} onPublish={() => onPublish(choice)} />} {adminTab === "audit" && <AuditPanel />}</section><aside className="case-side"><div><span>Assigned</span><b>R. Salmon</b></div><div><span>Stage</span><i className={statusClass(status)}>{status}</i></div><div><span>Submitted</span><b>9 Jul, 8:03pm</b></div><div><span>Consent</span><b>Accepted · notice v2.1</b></div><div><span>Retention</span><b>13 Oct 2026</b></div><button className="button ghost full" type="button" onClick={() => { setAdminTab("request"); }}>Request information</button><button className="button primary full" type="button" onClick={() => setAdminTab("decision")}>Decision</button></aside></main></div>;
}

function AdminOverview({ status }: { status: Status }) {
  return <><header className="case-title"><div><p className="eyebrow">Case overview</p><h1>Andre Whyte</h1><p>14 Barbican Rd, Apt 4, Kingston 6 · JMD $145,000 / month · D. Chambers Realty</p></div><i className={statusClass(status)}>{status}</i></header><div className="overview-columns"><section><p className="eyebrow">Submission</p><div className="info-list"><div><span>Consent</span><b>Accepted 7 Jul · notice v2.1</b></div><div><span>Submitted</span><b>9 Jul, 8:03pm</b></div><div><span>Documents</span><b>3 of 3 received</b></div><div><span>Employment status</span><b>Employed full-time</b></div></div></section><section><p className="eyebrow">Review checklist</p><div className="info-list"><div><span>Document review</span><i className="status complete">Complete</i></div><div><span>Employer verification</span><i className="status needs">In progress</i></div><div><span>Previous landlord</span><i className="status needs">Attempt 1 of 3</i></div><div><span>Affordability worksheet</span><i className="status awaiting">Not started</i></div></div></section></div><section className="activity"><p className="eyebrow">Recent activity</p><div><span>Today, 9:12am</span><p>R. Salmon opened <b>ncb-statement-apr-jun.pdf</b> <small>(access logged)</small></p></div><div><span>Today, 8:47am</span><p>Case assigned to R. Salmon by T. Facey</p></div><div><span>9 Jul, 8:03pm</span><p>Tenant submission received</p></div></section></>;
}

function DocumentReview({ onRequest }: { onRequest: () => void }) {
  const [checked, setChecked] = useState(true);
  const [document, setDocument] = useState("Government ID");
  const documents = [{ name: "Government ID", state: "Reviewed" }, { name: "Employment letter", state: "Reviewed" }, { name: "Bank statement", state: "Open" }];
  return <div className="worksheet"><header><p className="eyebrow">Private worksheet</p><h1>Document review</h1><p>Record indicators, not conclusions. A fraud conclusion requires the separate escalation process.</p></header><div className="document-layout"><aside><p className="eyebrow">Documents</p>{documents.map((item) => <button className={document === item.name ? "document-item active" : "document-item"} type="button" key={item.name} onClick={() => setDocument(item.name)}>{item.name} <small>{item.state}</small></button>)}</aside><section className="document-preview"><div className="document-paper"><b>{document === "Government ID" ? "Jamaica National ID" : document === "Employment letter" ? "Jamaica Mutual Life · Employment Letter" : "NCB Account Statement"}</b><span>Andre Whyte · {document === "Bank statement" ? "Apr–Jun 2026" : "Document preview"}</span><div className="redacted-lines"><i /><i /><i /><i /><i /></div><small>Private document preview · access logged</small></div></section></div><div className="check-grid">{["Digital modification indicators", "Structural alignment indicators", "Date / timeline consistency", "Inbound source / contact legitimacy", "Readability / completeness"].map((item, index) => <div key={item}><span>{item}</span><button className={checked && index < 4 ? "choice selected" : "choice"} type="button" onClick={() => setChecked(!checked)}>{checked && index < 4 ? "No issue" : "Review"}</button></div>)}</div><div className="worksheet-note"><strong>Readability issue noted:</strong> Bank statement pages 2–3 are too blurred to review. Suggested action: request a replacement from the tenant.</div><div className="inline-actions"><LocalActionButton label="Save checklist" completeLabel="Checklist saved" /><button className="button ghost" type="button" onClick={onRequest}>Request clearer document</button></div></div>;
}

function VerificationWorksheet({ title }: { title: string }) {
  const [outcome, setOutcome] = useState("Follow-up");
  return <div className="worksheet"><header><p className="eyebrow">Private worksheet</p><h1>{title}</h1><p>Use the authorized script and record the result of each contact attempt.</p></header><div className="attempt-card"><div><span>Reference contact</span><b>{title.startsWith("Employer") ? "Jamaica Mutual Life · HR" : "Harbour View Rentals · P. Brown"}</b></div><div><span>Attempt 1</span><b>Today, 10:15am · no answer</b></div><div><span>Attempt 2</span><b>Not yet made</b></div></div><label className="stack-label">Notes<textarea rows={5} defaultValue={title.startsWith("Employer") ? "Called HR main line. Waiting for a return call from the authorized contact." : "Voicemail left for property manager. Follow up tomorrow."} /></label><p className="eyebrow">Outcome</p><div className="segmented outcome-buttons">{["Confirmed", "Unable to reach", "Refused", "Follow-up"].map((item) => <button key={item} className={outcome === item ? "selected" : ""} type="button" onClick={() => setOutcome(item)}>{item}</button>)}</div><p className="helper">“Unable to reach” is recorded separately from a negative reference.</p><LocalActionButton label="Save worksheet" completeLabel="Worksheet saved" /></div>;
}

function AffordabilityPanel() {
  const [income, setIncome] = useState("438500");
  const ratio = Math.round((145000 / Number(income || 1)) * 1000) / 10;
  return <div className="worksheet"><header><p className="eyebrow">Private worksheet</p><h1>Affordability worksheet</h1><p>Exact figures stay inside the review team. The landlord sees only the property-specific result.</p></header><div className="info-list affordability-list"><div><span>Proposed monthly rent</span><b>JMD $145,000</b></div><div><span>Verified monthly net baseline</span><label className="inline-field">JMD $<input inputMode="numeric" value={income} onChange={(event) => setIncome(event.target.value.replace(/\D/g, ""))} /></label></div><div><span>Exchange-rate source</span><b>Not required — all figures JMD</b></div><div><span>Rule applied</span><b>Rent ≤ 33.3% of verified net</b></div><div><span>Calculated ratio</span><b>{ratio}% — {ratio <= 33.3 ? "within threshold" : "above threshold"}</b></div></div><div className={ratio <= 33.3 ? "safe-preview good" : "safe-preview bad"}><p className="eyebrow">Landlord-safe preview</p><strong>{ratio <= 33.3 ? "Meets the affordability requirement for this property." : "Does not meet the affordability requirement for this property."}</strong></div><label className="confirm-row"><input type="checkbox" /> I confirm the baseline uses verified inputs and the policy rule above.</label><LocalActionButton label="Save worksheet" completeLabel="Worksheet saved" /></div>;
}

function RequestInfoPanel({ onSend }: { onSend: () => void }) {
  const [sent, setSent] = useState(false);
  return <div className="worksheet"><header><p className="eyebrow">Tenant-safe communication</p><h1>Request more information</h1><p>The tenant sees only the message below. Internal notes, reason codes and financial figures are never included.</p></header><div className="two-field"><label>Category<select defaultValue="replacement"><option value="replacement">Replacement document</option><option>Additional information</option></select></label><label>Due date<input type="date" defaultValue="2026-07-16" /></label></div><label className="stack-label">Requested item<select defaultValue="statement"><option value="statement">Bank statement — clearer copy</option><option>Employment letter</option><option>Government ID</option></select></label><label className="stack-label">Tenant-safe message<textarea rows={5} defaultValue="The photo of pages 2–3 of your bank statement is too blurred to read. Please upload a clearer photo or the PDF from your online banking. Everything else you sent is fine." /></label><div className="sms-preview"><p className="eyebrow">Preview — what Andre receives</p><p><b>SecureHomeRental:</b> One document needs to be replaced for request SHR-2417. Due Wednesday 16 July. Sign in with your secure link to view and upload.</p></div>{sent && <div className="action-success">Request sent. Andre now sees this item as action required.</div>}<div className="inline-actions"><button className="button primary" type="button" onClick={() => { onSend(); setSent(true); }}>{sent ? "Request sent" : "Send and log request"}</button><LocalActionButton label="Save draft" completeLabel="Draft saved" className="button ghost" /></div></div>;
}

function DecisionPanel({ choice, setChoice, onPublish }: { choice: Result; setChoice: (result: Result) => void; onPublish: () => void }) {
  const [published, setPublished] = useState(false);
  return <div className="worksheet"><header><p className="eyebrow">Decision</p><h1>Review the result before publication.</h1><p>Publishing shares only the landlord preview panel. Internal reasoning never leaves the review workspace.</p></header><div className="decision-grid"><section className="internal-decision"><p className="eyebrow">Internal — never shared</p><label>Internal outcome<select value={choice} onChange={(event) => setChoice(event.target.value as Result)}><option>Meets the affordability requirement for this property.</option><option>Does not meet the affordability requirement for this property.</option><option>Unable to verify</option></select></label><label>Reason code<select defaultValue="AFF-01"><option>AFF-01 · ratio within policy</option><option>REF-02 · verification incomplete</option><option>DOC-03 · documentation unavailable</option></select></label><div className="info-list compact-list"><div><span>Document review</span><i className="status complete">Complete</i></div><div><span>Employer verification</span><i className="status complete">Complete</i></div><div><span>Previous landlord</span><i className="status complete">Complete</i></div><div><span>Affordability worksheet</span><i className="status complete">Complete</i></div></div><label className="stack-label">Internal notes<textarea rows={3} defaultValue="All checks consistent. Written employer confirmation on file." /></label></section><section className="landlord-preview"><p className="eyebrow">Landlord preview — exactly what publishes</p><div className="preview-card"><span className="status complete">Verification complete</span><h2>{choice}</h2><div><span>Property</span><b>14 Barbican Rd, Apt 4</b><span>Rent evaluated</span><b>JMD $145,000 / month</b><span>Valid through</span><b>13 October 2026</b><span>Reference</span><b>SHR-2417-R1</b></div></div><div className="privacy-pass"><b>Privacy check passed.</b> No documents, figures, reference details or internal codes detected in the preview.</div>{published && <div className="action-success">Result published. The landlord can now view the property-specific outcome.</div>}<button className="button primary full" type="button" disabled={published} onClick={() => { onPublish(); setPublished(true); }}>{published ? "Result published" : "Publish result to landlord"}</button><div className="inline-actions"><LocalActionButton label="Save draft" completeLabel="Draft saved" className="button ghost" /><LocalActionButton label="Escalate to supervisor" completeLabel="Escalated" className="button ghost" /></div></section></div></div>;
}

function AuditPanel() {
  return <div className="worksheet"><header><p className="eyebrow">Logged activity</p><h1>Case audit history</h1><p>Events show who acted, when they acted, and safe metadata about the action. Private document contents are not copied into this history.</p></header><div className="audit-list"><div><time>Today, 10:42am</time><p>R. Salmon saved the document review checklist.</p></div><div><time>Today, 10:15am</time><p>R. Salmon recorded employer verification attempt 1.</p></div><div><time>Today, 9:12am</time><p>R. Salmon opened <b>ncb-statement-apr-jun.pdf</b> <small>(access logged)</small>.</p></div><div><time>Today, 8:47am</time><p>T. Facey assigned the case to R. Salmon.</p></div><div><time>9 Jul, 8:03pm</time><p>Tenant submission received.</p></div><div><time>7 Jul, 2:18pm</time><p>Tenant consent accepted · privacy notice v2.1.</p></div></div></div>;
}

function RetentionQueue({ onNavigate }: { onNavigate: (view: string) => void }) {
  return <div className="app-shell admin-shell"><AppHeader role="Admin" current="admin-retention" onNavigate={onNavigate} /><main className="dashboard-content"><div className="page-title-row"><div><p className="eyebrow">Operational compliance</p><h1>Retention and deletion</h1></div></div><div className="retention-summary"><article><strong>2</strong><span>Due this week</span></article><article><strong>1</strong><span>Action required</span></article><article><strong>18</strong><span>Completed this month</span></article></div><div className="retention-table"><div className="admin-head"><span>Case</span><span>Finalized</span><span>Retention policy</span><span>Scheduled deletion</span><span>Storage scope</span><span>Last result</span></div><div className="admin-row"><b>SHR-2371</b><span>12 Jun 2026</span><span>Policy v3</span><strong>Today</strong><span>Primary storage + backup queue</span><i className="status needs">Action required</i></div><div className="admin-row"><b>SHR-2374</b><span>14 Jun 2026</span><span>Policy v3</span><strong>14 Jul 2026</strong><span>Primary storage + backup queue</span><i className="status awaiting">Scheduled</i></div><div className="admin-row"><b>SHR-2348</b><span>8 Jun 2026</span><span>Policy v3</span><strong>8 Jul 2026</strong><span>Primary storage + backup queue</span><i className="status complete">Deleted</i></div></div><p className="privacy-footnote">Deletion failures require escalation. Records show policy, scope and result without storing source document contents in the audit log.</p></main></div>;
}

export default function Home() {
  const [view, setView] = useState("landing");
  const [properties, setProperties] = useState<Property[]>(initialProperties);
  const [requests, setRequests] = useState<VerificationRequest[]>(initialRequestRows);
  const [selectedPropertyId, setSelectedPropertyId] = useState(initialProperties[0].id);
  const [selectedRequestId, setSelectedRequestId] = useState(initialRequestRows[0].id);
  const [status, setStatus] = useState<Status>("Awaiting tenant");
  const [result, setResult] = useState<Result>("Meets the affordability requirement for this property.");
  const [adminTab, setAdminTab] = useState<AdminTab>("overview");
  const [needsInfo, setNeedsInfo] = useState(false);

  function navigate(nextView: string) {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const selectedRequest = requests.find((request) => request.id === selectedRequestId) ?? requests[0];

  function openRequest(id: string) {
    setSelectedRequestId(id);
    navigate("landlord-detail");
  }

  function startInvitation(propertyId = selectedPropertyId) {
    setSelectedPropertyId(propertyId);
    navigate("landlord-new");
  }

  function addProperty(property: Omit<Property, "id">) {
    const savedProperty = { ...property, id: `property-${Date.now()}` };
    setProperties((current) => [...current, savedProperty]);
    setSelectedPropertyId(savedProperty.id);
    navigate("landlord-properties");
  }

  function sendInvitation(invitation: Invitation) {
    const request: VerificationRequest = {
      ...invitation,
      id: `SHR-${2420 + requests.length}`,
      invited: "Invitation just sent",
      status: "Awaiting tenant",
    };
    setRequests((current) => [request, ...current]);
    setSelectedRequestId(request.id);
    setStatus("Awaiting tenant");
    navigate("landlord-confirmation");
  }

  function requestMoreInformation() {
    setNeedsInfo(true);
    setStatus("More information required");
    setRequests((current) => current.map((request) => request.id === "SHR-2417" ? { ...request, status: "More information required" } : request));
    setAdminTab("request");
  }

  function publishResult(choice: Result) {
    setResult(choice);
    setStatus("Complete");
    setRequests((current) => current.map((request) => request.id === "SHR-2417" ? { ...request, status: "Complete" } : request));
    setNeedsInfo(false);
    setAdminTab("decision");
  }

  let screen: ReactNode;
  if (view === "how-it-works") screen = <HowItWorks onNavigate={navigate} />;
  else if (view === "privacy") screen = <PrivacyPage onNavigate={navigate} />;
  else if (view === "support") screen = <SupportPage onNavigate={navigate} />;
  else if (view === "sign-in") screen = <SignIn onNavigate={navigate} />;
  else if (view === "landlord-dashboard") screen = <LandlordDashboard properties={properties} requests={requests} onNavigate={navigate} onOpenRequest={openRequest} onStartInvitation={startInvitation} />;
  else if (view === "landlord-properties") screen = <LandlordProperties properties={properties} requests={requests} onNavigate={navigate} onStartInvitation={startInvitation} />;
  else if (view === "landlord-add-property") screen = <AddProperty onNavigate={navigate} onSubmit={addProperty} />;
  else if (view === "landlord-requests") screen = <LandlordRequests properties={properties} requests={requests} onNavigate={navigate} onOpenRequest={openRequest} onStartInvitation={startInvitation} />;
  else if (view === "landlord-new") screen = <NewRequest properties={properties} initialPropertyId={selectedPropertyId} onNavigate={navigate} onSubmit={sendInvitation} />;
  else if (view === "landlord-confirmation") screen = <RequestConfirmation request={selectedRequest} onNavigate={navigate} />;
  else if (view === "landlord-detail") screen = <LandlordDetail request={selectedRequest} result={result} onNavigate={navigate} />;
  else if (view === "tenant-invitation") screen = <TenantInvitation onNavigate={navigate} />;
  else if (view === "tenant-consent") screen = <TenantConsent onNavigate={navigate} />;
  else if (view === "tenant-details") screen = <TenantDetails onNavigate={navigate} />;
  else if (view === "tenant-references") screen = <TenantReferences onNavigate={navigate} />;
  else if (view === "tenant-documents") screen = <TenantDocuments onNavigate={navigate} />;
  else if (view === "tenant-review") screen = <TenantReview onNavigate={navigate} />;
  else if (view === "tenant-submitted") screen = <TenantSubmitted needsInfo={needsInfo} onNavigate={navigate} />;
  else if (view === "tenant-withdraw") screen = <TenantWithdraw onNavigate={navigate} />;
  else if (view === "tenant-unrecognized") screen = <TenantUnrecognized onNavigate={navigate} />;
  else if (view === "admin-queue") screen = <AdminQueue status={status} onNavigate={navigate} />;
  else if (view === "admin-case") screen = <AdminCase adminTab={adminTab} setAdminTab={setAdminTab} status={status} result={result} onPublish={publishResult} onRequestInfo={requestMoreInformation} onNavigate={navigate} />;
  else if (view === "admin-retention") screen = <RetentionQueue onNavigate={navigate} />;
  else screen = <PublicLanding onNavigate={navigate} />;

  return <>{screen}</>;
}
