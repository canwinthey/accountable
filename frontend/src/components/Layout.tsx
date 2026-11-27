import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { errorMessage } from "../api/client";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/pipeline", label: "Pipeline" },
  { to: "/deals", label: "Deals" },
  { to: "/contacts", label: "Contacts" },
  { to: "/organizations", label: "Organizations" },
];

export function Layout() {
  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <div className="brand">Accountable</div>
        <div className="tagline">Know where every deal stands</div>
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
  crumb,
}: {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  crumb?: ReactNode;
}) {
  return (
    <>
      {crumb ? <div className="crumb">{crumb}</div> : null}
      <div className="title-row">
        <div>
          <h1>{title}</h1>
          {subtitle ? <div className="subtitle">{subtitle}</div> : null}
        </div>
        <div className="actions">{children}</div>
      </div>
    </>
  );
}

/** Shows loading and error states, then the content once the data is there. */
export function QueryGate<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <p className="empty">Loading</p>;
  if (query.isError) {
    return (
      <div className="panel" role="alert">
        <p>{errorMessage(query.error)}</p>
        <button className="btn small" type="button" onClick={() => query.refetch()}>
          Try again
        </button>
      </div>
    );
  }
  return <>{children(query.data)}</>;
}
