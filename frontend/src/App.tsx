import { Route, Routes } from "react-router-dom";
import { Layout, PageHeader } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import ContactDetail from "./pages/ContactDetail";
import Contacts from "./pages/Contacts";
import DealDetail from "./pages/DealDetail";
import Deals from "./pages/Deals";
import OrganizationDetail from "./pages/OrganizationDetail";
import Organizations from "./pages/Organizations";

function Soon({ title }: { title: string }) {
  return <PageHeader title={title} />;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Soon title="Dashboard" />} />
          <Route path="pipeline" element={<Soon title="Pipeline" />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<DealDetail />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="contacts/:id" element={<ContactDetail />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="organizations/:id" element={<OrganizationDetail />} />
          <Route path="*" element={<PageHeader title="Page not found" />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
