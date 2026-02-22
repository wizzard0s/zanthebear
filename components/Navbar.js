import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiLogout } from '../utils/api';
import { useRouter } from 'next/router';
import styles from './Navbar.module.css';

export default function Navbar() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    try { await apiLogout(token); } catch (_) {}
    logout();
    router.push('/login');
  };

  const publicLinks = [
    { href: '/#home',    label: 'Home' },
    { href: '/#contact', label: 'Contact' },
  ];

  const navLinks = () => {
    if (!user) return [];
    const type = user.type;
    const links = [];
    if (type === 'trainer') {
      links.push(...publicLinks);
      links.push({ href: '/trainer-dashboard', label: 'Trainer Panel' });
    }
    if (type === 'affiliate') {
      links.push(...publicLinks);
      links.push({ href: '/affiliate', label: 'Affiliate Panel' });
    }
    if (type === 'admin' || type === 'manager') {
      links.push({ href: '/admin', label: 'Dashboard' });
      links.push({ href: '/package-manager', label: 'Packages' });
      links.push({ href: '/trainer-management', label: 'Trainers' });
      links.push({ href: '/commissions', label: 'Commissions' });
      links.push({ href: '/users', label: 'Users' });
    }
    return links;
  };

  return (
    <nav className={styles.nav}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <Image src="/images/zanthebear.png" alt="ZantheBear" width={40} height={40} className={styles.logo} />
          <span className={styles.brandName}>ZantheBear</span>
        </Link>

        <button className={styles.hamburger} onClick={() => setMenuOpen(!menuOpen)}>&#9776;</button>

        {!user && (
          <ul className={`${styles.links} ${menuOpen ? styles.open : ''}`}>
            {publicLinks.map((l) => (
              <li key={l.href}>
                <a href={l.href} className={styles.link} onClick={() => setMenuOpen(false)}>{l.label}</a>
              </li>
            ))}
            <li className={styles.loginItem}>
              <Link href="/login" className={styles.loginBtn} onClick={() => setMenuOpen(false)}>Login</Link>
            </li>
          </ul>
        )}

        {user && (
          <ul className={`${styles.links} ${menuOpen ? styles.open : ''}`}>
            {navLinks().map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={`${styles.link} ${router.pathname === l.href ? styles.active : ''}`}
                      onClick={() => setMenuOpen(false)}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li className={styles.userInfo}>
              <span className={styles.username}>{user.username}</span>
            </li>
            <li>
              <button className={styles.logoutBtn} onClick={handleLogout}>Sign Out</button>
            </li>
          </ul>
        )}
      </div>
    </nav>
  );
}
