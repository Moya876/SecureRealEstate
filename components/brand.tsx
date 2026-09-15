import Image from "next/image";
import Link from "next/link";
export function Brand({ inverse = false }: { inverse?: boolean }) { return <Link className={`wordmark${inverse ? " inverse" : ""}`} href="/" aria-label="SecureHomeRental home"><span className="brand-lockup"><Image src="/secure-home-logo-mark.png" alt="" width={24} height={28} /><span>SecureHomeRental</span></span></Link>; }
