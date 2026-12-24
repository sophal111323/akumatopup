import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProfileClient from "./ProfileClient";

export const metadata: Metadata = {
  title: "គណនីរបស់ខ្ញុំ",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[75vh] max-w-3xl px-4 pb-16 pt-5 sm:pt-9">
        <ProfileClient />
      </main>
      <Footer />
    </>
  );
}
