import { AuthPage } from "@/components/auth-page";
export default function Page(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <AuthPage mode="forgot-password" {...props} />; }
