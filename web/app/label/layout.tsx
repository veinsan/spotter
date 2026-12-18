import type { Metadata } from "next";

export const metadata: Metadata = { title: "Label per orang | SPOTTER", robots: { index: false } };

/** Team labeling tool (handoff idea 1). Not linked from the public pages. */
export default function LabelLayout({ children }: { children: React.ReactNode }) {
  return <div className="wrap page">{children}</div>;
}
