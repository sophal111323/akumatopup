import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HistoryClient from "./HistoryClient";

export const metadata: Metadata = {
  title: "ប្រវត្តិការបញ្ជាទិញ",
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[75vh] max-w-3xl px-4 pb-16 pt-5 sm:pt-9">
        <HistoryClient />
      </main>
      <Footer />
    </>
  );
}
