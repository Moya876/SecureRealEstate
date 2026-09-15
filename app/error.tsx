"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="content-page"><h1>We couldn&apos;t load this page.</h1><p>Please try again. If the problem continues, contact the team managing your application.</p><button type="button" className="button primary" onClick={reset}>Try again</button></main>; }
