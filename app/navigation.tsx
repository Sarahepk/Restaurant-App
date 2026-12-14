import { Utensils } from "lucide-react";

export function Navigation({ menu = false }) {
  return <header className="topbar">
    <div className="shell topbar-inner">
      <a className="brand" href="/"><Utensils size={19} aria-hidden="true" /> Bella Vista</a>
      <nav className="flex items-center gap-1">
        <a className="nav-item" href="/" aria-current={menu ? undefined : "page"}>Reservierungen</a>
        <a className="nav-item" href="/speisekarte" aria-current={menu ? "page" : undefined}>Speisekarte</a>
      </nav>
    </div>
  </header>;
}
