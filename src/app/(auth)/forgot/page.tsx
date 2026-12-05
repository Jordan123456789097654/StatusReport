import Link from "next/link";
import { Button, Card, Field, Flash, Input } from "@/components/ui";
import { requestReset } from "./actions";

export const metadata = { title: "Reset password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <Card className="p-7">
      <h1 className="text-xl font-semibold">Reset your password</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Enter your account email and we'll send you a link to choose a new password.</p>
      <Flash error={sp.error} />
      {sp.sent ? (
        <p className="rounded-lg border border-line bg-card-2 px-4 py-3 text-sm">
          If an account exists for that email, a reset link is on its way. The link expires in one hour.
        </p>
      ) : (
        <form action={requestReset} className="space-y-4">
          <Field label="Email">
            <Input name="email" type="email" required autoComplete="email" autoFocus />
          </Field>
          <Button variant="primary" className="w-full">
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-fg underline underline-offset-2">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}
