"use client";
import dynamic from "next/dynamic";
export const LazyPdf = dynamic(() => import("./pdf-viewer"), { ssr: false, loading: () => <div className="h-96 animate-pulse rounded-2xl bg-sky-50" /> });
