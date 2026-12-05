import Link from "next/link";
import { Button, Card, Field, Flash, Input } from "@/components/ui";
import { resetPassword } from "../../forgot/actions";

export const metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  return (
    <Card className="p-7">
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-muted">At least 8 characters. Signing in again is required on every device afterwards.</p>
      <Flash error={sp.error} />
      <form action={resetPassword} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <Field label="New password">
          <Input name="password" type="password" required minLength={8} autoComplete="new-password" autoFocus />
        </Field>
        <Button variant="primary" className="w-full">
          Update password
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/forgot" className="text-fg underline underline-offset-2">
          Request a new link
        </Link>
      </p>
    </Card>
  );
}
