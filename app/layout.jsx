import './globals.css';

export const metadata = {
  title: 'NginxPulse — VPS & Nginx Admin Control Panel',
  description: 'Modern graphical control panel for Nginx reverse proxies, SSL certificates, and VPS application deployment',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-[#080d1a] text-slate-100 min-h-screen antialiased flex flex-col font-sans selection:bg-cyan-500 selection:text-black">
        {children}
      </body>
    </html>
  );
}
