import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Trips from "./pages/Trips";
import TripDetail from "./pages/TripDetail";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import TravelBuilder from "./pages/TravelBuilder";
import NotFound from "./pages/NotFound";
import AgencyDashboard from "./component/pages/AgencyDashboard";
import GuideDashboard from "./component/pages/GuideDashboard";
import ProtectedRoute from "@/components/routing/ProtectedRoute";
import Forbidden from "./pages/Forbidden";
import { ROLES } from "@/constants/roles";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trips" element={<Trips />} />
          <Route path="/trips/:id" element={<TripDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={[ROLES.ROLE_ADMIN]}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency-dashboard"
            element={
              <ProtectedRoute roles={[ROLES.AGENCY]}>
                <AgencyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/guide-dashboard"
            element={
              <ProtectedRoute roles={[ROLES.GUIDE]}>
                <GuideDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/travel-builder"
            element={
              <ProtectedRoute roles={[ROLES.TRAVELER]}>
                <TravelBuilder />
              </ProtectedRoute>
            }
          />
          <Route path="/403" element={<Forbidden />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
