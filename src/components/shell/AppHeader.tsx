import { useI18n, type MessageKey } from "../../i18n";
import { routeToHash, useRoute, type Route } from "../../router";
import { LanguageSwitch } from "../common/LanguageSwitch";
import { ThemeToggle } from "../common/ThemeToggle";
import { ShortcutHelp } from "./ShortcutHelp";

interface NavItem {
  readonly route: Route;
  readonly label: MessageKey;
  /** Shown above the label in the tab bar on phones. */
  readonly icon: string;
  /** Route names that mark this item as current. */
  readonly matches: readonly Route["name"][];
}

const NAV_ITEMS: readonly NavItem[] = [
  { route: { name: "home" }, label: "nav.home", icon: "🏠", matches: ["home"] },
  {
    route: { name: "sets" },
    label: "nav.sets",
    icon: "📚",
    matches: ["sets", "setEditor"],
  },
  {
    route: { name: "train" },
    label: "nav.train",
    icon: "💪",
    matches: ["train", "trainMode"],
  },
  {
    route: { name: "stats" },
    label: "nav.stats",
    icon: "📊",
    matches: ["stats"],
  },
  {
    route: { name: "trophies" },
    label: "nav.trophies",
    icon: "🏆",
    matches: ["trophies"],
  },
  {
    route: { name: "games" },
    label: "nav.games",
    icon: "🎮",
    matches: ["games", "game"],
  },
];

/**
 * App title, main navigation, settings, language switch and theme toggle. On
 * phones the navigation is a tab bar at the bottom of the screen, which has room
 * for six tabs; settings are therefore a separate link next to the title.
 */
export function AppHeader() {
  const { t } = useI18n();
  const current = useRoute();

  return (
    <header className="app-header">
      <p className="app-title">{t("app.title")}</p>
      <nav aria-label={t("nav.label")} className="app-nav">
        <ul>
          {NAV_ITEMS.map((item) => (
            <li key={item.route.name}>
              <a
                href={routeToHash(item.route)}
                aria-current={
                  item.matches.includes(current.name) ? "page" : undefined
                }
              >
                <span className="app-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {t(item.label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="app-header-actions">
        <a
          href={routeToHash({ name: "settings" })}
          className="app-settings-link"
          aria-current={current.name === "settings" ? "page" : undefined}
        >
          <span className="app-settings-icon" aria-hidden="true">
            ⚙️
          </span>
          <span className="app-settings-label">{t("nav.settings")}</span>
        </a>
        <LanguageSwitch />
        <ThemeToggle />
        <ShortcutHelp />
      </div>
    </header>
  );
}
