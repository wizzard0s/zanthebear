import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import Link from 'next/link';
import Image from 'next/image';
import styles from './index.module.css';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      const dest = { trainer: '/trainer-dashboard', affiliate: '/affiliate', admin: '/admin', manager: '/admin' };
      router.push(dest[user.type] || '/login');
    }
  }, [user, loading]);

  if (loading) return null;
  if (user) return null;

  return (
    <div className={styles.page}>

      {/* ── Hero ── */}
      <section id="home" className={styles.hero}>
        <div className={styles.heroBg} />
        <div className={styles.heroContent}>
          <Image src="/images/zanthebear.png" alt="ZantheBear" width={110} height={110} className={styles.heroLogo} />
          <h1 className={styles.heroTitle}>ZantheBear</h1>
          <p className={styles.heroSub}>Premium Personal Training &amp; Wellness</p>
          <p className={styles.heroTagline}>
            Expert trainers. Proven results. Your journey starts here.
          </p>
          <div className={styles.heroCtas}>
            <a href="#contact" className={styles.ctaPrimary}>Get in Touch</a>
          </div>
        </div>
      </section>

      {/* ── About ── */}
      {false && <section id="about" className={styles.section}>
        <div className={styles.sectionInner}>
          <h2 className={styles.sectionTitle}>About ZantheBear</h2>
          <p className={styles.sectionLead}>
            ZantheBear is a boutique personal training studio built around one simple idea:
            every client deserves a programme as unique as they are.
          </p>
          <div className={styles.featureGrid}>
            {[
              { icon: '🏋️', title: 'Strength & Conditioning', desc: 'Build functional strength with periodised programmes tailored to your goals.' },
              { icon: '🧘', title: 'Flexibility & Recovery', desc: 'Mobility, yoga, and guided recovery sessions to keep you moving well.' },
              { icon: '🏃', title: 'Cardio & Endurance', desc: 'Structured cardio protocols that maximise fat loss and aerobic capacity.' },
              { icon: '🥗', title: 'Nutrition Guidance', desc: 'Practical eating strategies that complement your training without restriction.' },
            ].map(f => (
              <div key={f.title} className={styles.featureCard}>
                <div className={styles.featureIcon}>{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {/* ── Packages ── */}
      {false && <section id="packages" className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.sectionInner}>
          <h2 className={styles.sectionTitle}>Training Packages</h2>
          <p className={styles.sectionLead}>Choose the programme that fits your schedule and goals.</p>
          <div className={styles.packageGrid}>
            {[
              { name: 'Starter', sessions: '8 sessions', hours: '8 hours', badge: null },
              { name: 'Momentum', sessions: '16 sessions', hours: '16 hours', badge: 'Most Popular' },
              { name: 'Elite', sessions: '24 sessions', hours: '24 hours', badge: null },
            ].map(p => (
              <div key={p.name} className={`${styles.packageCard} ${p.badge ? styles.packageFeatured : ''}`}>
                {p.badge && <span className={styles.packageBadge}>{p.badge}</span>}
                <h3 className={styles.packageName}>{p.name}</h3>
                <p className={styles.packageDetail}>{p.sessions}</p>
                <p className={styles.packageDetail}>{p.hours} total training</p>
                <a href="#contact" className={p.badge ? styles.ctaPrimary : styles.ctaSecondary} style={{ marginTop: 16, display: 'inline-block' }}>
                  Enquire Now
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {/* ── Pricing ── */}
      {false && <section id="pricing" className={styles.section}>
        <div className={styles.sectionInner}>
          <h2 className={styles.sectionTitle}>Pricing</h2>
          <p className={styles.sectionLead}>All packages are priced per session. Contact us for current rates and promotions.</p>
          <div className={styles.pricingNote}>
            <p>Pricing is personalised based on your goals, schedule, and chosen trainer.</p>
            <p>Package discounts apply when purchasing 8 or more sessions upfront.</p>
            <a href="#contact" className={styles.ctaPrimary} style={{ marginTop: 20, display: 'inline-block' }}>Request a Quote</a>
          </div>
        </div>
      </section>}

      {/* ── Contact ── */}
      <section id="contact" className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.sectionInner}>
          <h2 className={styles.sectionTitle}>Contact Us</h2>
          <p className={styles.sectionLead}>Ready to start? Drop us a message and we will get back to you within 24 hours.</p>
          <div className={styles.contactGrid}>
            <div className={styles.contactInfo}>
              <div className={styles.contactItem}><span>📍</span><span>Table View, Cape Town, South Africa</span></div>
              <div className={styles.contactItem}><span>📧</span><a href="mailto:info@zanthebear.co.za">info@zanthebear.co.za</a></div>
              <div className={styles.contactItem}><span>🌐</span><span>zanthebear.co.za</span></div>
            </div>
            <form className={styles.contactForm} onSubmit={e => e.preventDefault()}>
              <input type="text"  placeholder="Your name"    required />
              <input type="email" placeholder="Your email"   required />
              <input type="tel"   placeholder="Phone number" />
              <textarea rows={4}  placeholder="Your message" required />
              <button type="submit" className={styles.ctaPrimary}>Send Message</button>
            </form>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className={styles.footer}>
        <p>© {new Date().getFullYear()} ZantheBear. All rights reserved.</p>
        <Link href="/login" className={styles.footerLogin}>Staff Login</Link>
      </footer>

    </div>
  );
}
