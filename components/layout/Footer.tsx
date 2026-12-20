import Link from "next/link";
import { Phone, Mail, MapPin, Clock, MessageCircle } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="text-2xl">🍕</span>
              <span className="text-2xl font-black text-white">
                Pizza <span className="text-red-500">Town</span>
              </span>
            </Link>
            <p className="text-sm text-gray-400 leading-relaxed">
              Sukkur&apos;s favourite pizza destination since 2012. Serving 16 signature pizza flavours, loaded burgers, wings &amp; more.
            </p>
            <a
              href="https://wa.me/923315633133?text=Hi! I would like to place an order."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors"
            >
              <MessageCircle size={14} />
              Order on WhatsApp
            </a>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: "Home", href: "/" },
                { label: "Menu", href: "/menu" },
                { label: "Reservations", href: "/reservations" },
                { label: "Track Order", href: "/track" },
                { label: "About Us", href: "/about" },
                { label: "Contact", href: "/contact" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-gray-400 hover:text-red-400 transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Contact</h4>
            <ul className="space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-2.5">
                <MapPin size={16} className="text-red-400 shrink-0 mt-0.5" />
                <span>Military Road, Near Public School, Sukkur</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <a href="tel:+923315633133" className="block hover:text-white">0331-5633133</a>
                  <a href="tel:+92715633138" className="block hover:text-white">071-5633138</a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail size={16} className="text-red-400 shrink-0" />
                <a href="mailto:pizzatownsukkur1@gmail.com" className="hover:text-white truncate">
                  pizzatownsukkur1@gmail.com
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Hours</h4>
            <ul className="space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-2.5">
                <Clock size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-white font-semibold">Mon – Sat</p>
                  <p>12:00 PM – 1:00 AM</p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-white font-semibold">Sunday</p>
                  <p>10:00 AM – 12:00 AM</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-800 py-5 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} Pizza Town Sukkur. All rights reserved.
      </div>
    </footer>
  );
}
