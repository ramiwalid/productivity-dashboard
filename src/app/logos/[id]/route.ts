import { eq } from "drizzle-orm";
import { db } from "@/db";
import { logos } from "@/db/schema";

export async function GET(_request: Request, { params }: RouteContext<"/logos/[id]">) {
  const { id } = await params;
  const [logo] = await db.select().from(logos).where(eq(logos.id, id));
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "content-type": "image/webp",
      "x-content-type-options": "nosniff",
      // The id is a hash of the image, so a given address never changes.
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}
