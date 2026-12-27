import Link from "next/link";
import { labels } from "@/lib/content";
import { nice } from "@/lib/typography";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>404</h1>
      <p>{nice(labels.notFound)}</p>
      <Link className="button full" href="/">
        {labels.back}
      </Link>
    </main>
  );
}
