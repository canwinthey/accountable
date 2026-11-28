import type { ReactNode } from "react";
import { Route, Routes, useParams } from "react-router-dom";
import { Layout, PageHeader } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import ContactDetail from "./pages/ContactDetail";
import Dashboard from "./pages/Dashboard";
import Contacts from "./pages/Contacts";
import DealDetail from "./pages/DealDetail";
import Deals from "./pages/Deals";
import OrganizationDetail from "./pages/OrganizationDetail";
import Organizations from "./pages/Organizations";
import Pipeline from "./pages/Pipeline";

/** Record pages only for whole-number ids, so a URL like /deals/abc never reaches the API. */
function RequireId({ children }: { children: ReactNode }) {
  const id = useParams().id ?? "";
  return /^[1-9]\d*$/.test(id) ? <>{children}</> : <PageHeader title="Page not found" />;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<RequireId><DealDetail /></RequireId>} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="contacts/:id" element={<RequireId><ContactDetail /></RequireId>} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="organizations/:id" element={<RequireId><OrganizationDetail /></RequireId>} />
          <Route path="*" element={<PageHeader title="Page not found" />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
