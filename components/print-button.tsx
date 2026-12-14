"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return <button className="print-trigger" onClick={() => window.print()}><Printer size={15} />{label}</button>;
}
