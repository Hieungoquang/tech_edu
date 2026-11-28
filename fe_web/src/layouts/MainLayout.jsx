import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AiChatWidget from '../components/AiChatWidget';

export default function MainLayout({ children, hideFooter = false, hideAi = false }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <main style={{ flex: '1 0 auto', width: '100%' }}>{children}</main>
      {!hideFooter && <Footer />}
      {!hideAi && <AiChatWidget />}
    </div>
  );
}
