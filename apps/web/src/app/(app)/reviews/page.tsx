import { getSession } from "@/lib/auth/session";
import { ReviewsClient } from "@/components/reviews/ReviewsClient";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const session = await getSession();
  if (!session) return null;

  return <ReviewsClient />;
}
