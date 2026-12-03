import { Link, NavLink } from "react-router";
import styles from "./AdminWorkspace.module.css";

const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  gallery: "M3 5h18v14H3z M3 15l5-5 5 5 3-3 5 5 M15 9h.01",
  calendar: "M3 6h18v15H3z M3 10h18 M8 3v5 M16 3v5 M8 15h2 M14 15h2",
  portfolio: "M4 4h16v16H4z M10 8l6 4-6 4z",
  edit: "M4 20l5-1 11-11-4-4L5 15z M13 7l4 4",
  settings: "M4 7h16 M4 17h16 M9 4v6 M15 14v6",
  shield: "M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z M8 12l3 3 5-6",
  plus: "M12 5v14 M5 12h14",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  search: "M15.5 15.5l4.5 4.5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
} as const;
type IconName = keyof typeof paths;

export function AdminIcon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

const shortcuts = [
  { to: "/admin", label: "Tableau de bord", icon: "grid" },
  { to: "/admin/galleries", label: "Galeries", icon: "gallery" },
  { to: "/admin/bookings", label: "Visios", icon: "calendar" },
  { to: "/admin/portfolio", label: "Portfolio", icon: "portfolio" },
] as const;

export function AdminNavigation({ disabled = false }: { disabled?: boolean } = {}) {
  return (
    <nav aria-label="Navigation de l’administration" className={styles.nav}>
      {shortcuts.map(({ to, icon, label }) => disabled ? (
        <span key={to} aria-disabled="true" className={styles.navLink}><AdminIcon name={icon} /><span>{label}</span></span>
      ) : (
        <NavLink key={to} to={to} end={to === "/admin"} className={styles.navLink}>
          <AdminIcon name={icon} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

const groups: ReadonlyArray<{ title: string; caption: string; cards: ReadonlyArray<{ to: string; title: string; body: string; icon: IconName }> }> = [
  {
    title: "Clients & projets", caption: "Le quotidien du studio",
    cards: [
      { to: "/admin/galleries", title: "Galeries clients", body: "Médias, publication et codes Mariés / Invités.", icon: "gallery" },
      { to: "/admin/bookings", title: "Rendez-vous visio", body: "Demandes, créneaux et dates bloquées.", icon: "calendar" },
      { to: "/admin/portfolio", title: "Portfolio public", body: "Photos, vidéos et catégories du site.", icon: "portfolio" },
    ],
  },
  {
    title: "Contenu du site", caption: "Les pages visibles par vos visiteurs",
    cards: [
      { to: "/admin/home", title: "Page d’accueil", body: "Textes et images de la page d’accueil.", icon: "edit" },
      { to: "/admin/about", title: "Page À propos", body: "Présentation et photos de l’équipe.", icon: "edit" },
      { to: "/admin/contact", title: "Page Contact", body: "Textes et coordonnées de contact.", icon: "edit" },
      { to: "/admin/pricing", title: "Formules et tarifs", body: "Prestations, options et prix FR / EN.", icon: "settings" },
    ],
  },
  {
    title: "Paramètres & données", caption: "Informations du studio et obligations",
    cards: [
      { to: "/admin/settings", title: "Textes et informations", body: "Informations générales et liens sociaux.", icon: "settings" },
      { to: "/admin/legal", title: "Pages légales", body: "Mentions légales, CGV, confidentialité et cookies.", icon: "shield" },
      { to: "/admin/data-retention", title: "Conservation et suppression des données", body: "Exports et gestion des données personnelles.", icon: "shield" },
    ],
  },
];

export function AdminDashboard() {
  return (
    <main className={styles.dashboard}>
      <section className={styles.hero} aria-labelledby="admin-dashboard-title">
        <p className={styles.eyebrow}>Studio Sempra</p>
        <h2 id="admin-dashboard-title">Tableau de bord</h2>
        <p>Vos galeries, vos rendez-vous et votre site au même endroit.</p>
        <Link className={styles.heroAction} to="/admin/galleries/new">
          <AdminIcon name="plus" /> Créer une galerie
        </Link>
      </section>
      {groups.map(({ title, caption, cards }, index) => (
        <section className={styles.group} key={title} aria-labelledby={`admin-group-${index}`}>
          <div className={styles.groupHeader}>
            <h2 id={`admin-group-${index}`}>{title}</h2><p>{caption}</p>
          </div>
          <div className={styles.cards}>
            {cards.map(({ to, title: cardTitle, body, icon }) => (
              <Link key={to} to={to} className={styles.tile}>
                <span className={styles.tileIcon}><AdminIcon name={icon} /></span>
                <span className={styles.tileCopy}><strong>{cardTitle}</strong><span>{body}</span></span>
                <span className={styles.tileArrow}><AdminIcon name="arrow" /></span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
