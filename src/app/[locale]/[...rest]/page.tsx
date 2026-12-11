import { notFound } from "next/navigation";

// Any unknown address under a language shows that language's 404, inside the layout (lang, header, footer).
export default function CatchAll() {
  notFound();
}
