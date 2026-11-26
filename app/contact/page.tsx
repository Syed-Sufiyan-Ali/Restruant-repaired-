import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import ContactForm from "@/components/sections/ContactForm";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <span className="inline-block bg-red-100 text-red-600 text-xs font-bold px-3.5 py-1.5 rounded-full uppercase tracking-wider mb-3">
            Get In Touch
          </span>
          <h1 className="text-4xl sm:text-5xl font-black text-gray-900">Contact Pizza Town</h1>
          <p className="text-gray-500 mt-2 max-w-xl mx-auto">
            Reach out for group events, custom orders, or quick support from our Sukkur team.
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <div className="lg:col-span-2 space-y-4">
            {[
              {
                icon: Phone,
                title: "Call Us",
                lines: ["0331-5633133", "071-5633138"],
              },
              {
                icon: Mail,
                title: "Email",
                lines: ["pizzatownsukkur1@gmail.com"],
              },
              {
                icon: MapPin,
                title: "Visit Restaurant",
                lines: ["Military Road, Near Public School", "Sukkur, Sindh 65200"],
              },
              {
                icon: Clock,
                title: "Opening Hours",
                lines: ["Mon–Sat: 12:00 PM – 1:00 AM", "Sunday: 10:00 AM – 12:00 AM"],
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                  <item.icon size={18} className="text-red-500" />
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">{item.title}</p>
                  {item.lines.map((line) => (
                    <p key={line} className="text-xs text-gray-500 mt-0.5">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            ))}

            <a
              href="https://wa.me/923315633133"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white py-3.5 rounded-2xl text-sm font-bold transition"
            >
              <MessageCircle size={17} /> Chat on WhatsApp
            </a>
          </div>

          <div className="lg:col-span-3">
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  );
}
