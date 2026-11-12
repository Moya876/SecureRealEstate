import { brandName } from "@/lib/brand";
import Link from "next/link";
export default function Page() { return <main className="content-page"><p className="eyebrow">{brandName}</p><h1>We&apos;re getting things ready.</h1><p className="lead">Account access is not available yet. Please check back soon.</p><Link className="button primary" href="/">Back to home</Link></main>; }
