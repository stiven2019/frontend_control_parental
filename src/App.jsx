import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LoadingState } from "./components/States";
import { AuthProvider } from "./context/AuthContext";
import { AlarmProvider } from "./context/AlarmContext";
import ProtectedRoute from "./components/ProtectedRoute";
import SubscriptionGuard from "./components/SubscriptionGuard";
import AdminGuard from "./components/AdminGuard";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./context/ThemeContext";
import UsageTracker from "./components/UsageTracker";

// Paginas cargadas bajo demanda (code splitting): el primer arranque descarga menos JavaScript.
// Welcome, Login y NotFound se mantienen en el paquete inicial.

import Welcome from "./pages/Welcome";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import ServiceWorkerNavigation from "./components/ServiceWorkerNavigation";
const Register = lazy(() => import("./pages/Register"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const GuestExplore = lazy(() => import("./pages/GuestExplore"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminRegister = lazy(() => import("./pages/AdminRegister"));
const CalendarPage = lazy(() => import("./pages/CalendarPage"));
const PregnancyTimeline = lazy(() => import("./pages/PregnancyTimeline"));
const BabyPage = lazy(() => import("./pages/BabyPage"));
const PostnatalCarnetPage = lazy(() => import("./pages/PostnatalCarnetPage"));
const PartnerPage = lazy(() => import("./pages/PartnerPage"));
const Album = lazy(() => import("./pages/Album"));
const Journal = lazy(() => import("./pages/Journal"));
const Symptoms = lazy(() => import("./pages/Symptoms"));
const MedicalControls = lazy(() => import("./pages/MedicalControls"));
const BabyGestationalControls = lazy(() => import("./pages/BabyGestationalControls"));
const Medications = lazy(() => import("./pages/Medications"));
const Reminders = lazy(() => import("./pages/Reminders"));
const Documents = lazy(() => import("./pages/Documents"));
const Countdown = lazy(() => import("./pages/Countdown"));
const Profile = lazy(() => import("./pages/Profile"));
const MomCarePage = lazy(() => import("./pages/ContentPages").then((m) => ({ default: m.MomCarePage })));
const BabyCarePage = lazy(() => import("./pages/ContentPages").then((m) => ({ default: m.BabyCarePage })));
const BabyDevelopmentGuide = lazy(() => import("./pages/BabyDevelopmentGuide"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const EmotionalWellbeingPage = lazy(() => import("./pages/EmotionalWellbeingPage"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const FamilyLinkPage = lazy(() => import("./pages/FamilyLinkPage"));
const Exercises = lazy(() => import("./pages/Exercises"));
const Stories = lazy(() => import("./pages/Stories"));
const Foods = lazy(() => import("./pages/Foods"));
const Support = lazy(() => import("./pages/Support"));
const MemoryBook = lazy(() => import("./pages/MemoryBook"));

export default function App() {
  return (
    <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <AlarmProvider>
          <UsageTracker />
          <ServiceWorkerNavigation />
          <ErrorBoundary>
            <Suspense fallback={<LoadingState />}>
            <Routes>
              <Route path="/" element={<Welcome />} />
            <Route path="/iniciar-sesion" element={<Login />} />
            <Route path="/crear-cuenta" element={<Register />} />
            <Route path="/recuperar-contrasena" element={<ForgotPassword />} />
            <Route path="/restablecer-contrasena" element={<ResetPassword />} />
            <Route path="/vincular" element={<FamilyLinkPage />} />
            <Route path="/terminos-y-condiciones" element={<TermsPage />} />
            <Route path="/soporte" element={<Support />} />
            <Route path="/alimentos" element={<ProtectedRoute><Foods /></ProtectedRoute>} />
            <Route path="/explorar/*" element={<GuestExplore />} />

            <Route
              path="/configuracion-inicial"
              element={
                <ProtectedRoute>
                  <Onboarding />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inicio"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/registro" element={<AdminRegister />} />
            <Route path="/admin/setup" element={<AdminRegister />} />
            <Route
              path="/admin"
              element={
                <AdminGuard>
                  <AdminPanel />
                </AdminGuard>
              }
            />
            <Route
              path="/panel-administrativo"
              element={
                <AdminGuard>
                  <AdminPanel />
                </AdminGuard>
              }
            />
            <Route
              path="/calendario"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="calendario"
                    moduleName="Calendario de Embarazo"
                  >
                    <CalendarPage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/mi-embarazo"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="embarazo_timeline"
                    moduleName="Línea de Tiempo del Embarazo"
                  >
                    <PregnancyTimeline />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/mi-bebe"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="gestacion"
                    moduleName="Mi Bebé en Gestación"
                  >
                    <BabyPage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/carnet-bebe"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="carnet_bebe"
                    moduleName="Carnet de Salud Infantil"
                  >
                    <ErrorBoundary moduleName="Carnet de Salud Infantil">
                      <PostnatalCarnetPage />
                    </ErrorBoundary>
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bebe-nacido"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="carnet_bebe"
                    moduleName="Carnet de Salud Infantil"
                  >
                    <ErrorBoundary moduleName="Carnet de Salud Infantil">
                      <PostnatalCarnetPage />
                    </ErrorBoundary>
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/papa"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="papa"
                    moduleName="Módulo de Papá y Pareja"
                  >
                    <PartnerPage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />

            {/* Módulos con restricción de suscripción para nuevos usuarios */}
            <Route
              path="/album"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="album"
                    moduleName="Álbum de Fotos"
                  >
                    <Album />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/diario"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="diario"
                    moduleName="Diario de Emociones"
                  >
                    <Journal />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/controles"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="control_medico"
                    moduleName="Control Médico"
                  >
                    <MedicalControls />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/controles-bebe"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="control_medico"
                    moduleName="Control Gestacional del Bebé"
                  >
                    <BabyGestationalControls />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/control-gestacional-bebe"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="control_medico"
                    moduleName="Control Gestacional del Bebé"
                  >
                    <BabyGestationalControls />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/recordatorios"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="recordatorios"
                    moduleName="Recordatorios"
                  >
                    <Reminders />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/documentos"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="documentos"
                    moduleName="Documentos y Ecografías"
                  >
                    <Documents />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bienestar-emocional"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="test_emocional"
                    moduleName="Test Emocional"
                  >
                    <EmotionalWellbeingPage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/test-emocional"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="test_emocional"
                    moduleName="Test Emocional"
                  >
                    <EmotionalWellbeingPage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />

            {/* Módulos estándar gratuitos: Medicamentos, Síntomas y Guía de Desarrollo */}
            <Route
              path="/medicamentos"
              element={
                <ProtectedRoute>
                  <Medications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sintomas"
              element={
                <ProtectedRoute>
                  <Symptoms />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guia-desarrollo"
              element={
                <ProtectedRoute>
                  <BabyDevelopmentGuide />
                </ProtectedRoute>
              }
            />

            {/* Módulos restringidos por suscripción */}
            <Route
              path="/cuenta-regresiva"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="cuenta_regresiva"
                    moduleName="Cuenta Regresiva"
                  >
                    <Countdown />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cuidados-mama"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="cuidados_mama"
                    moduleName="Cuidados de Mamá"
                  >
                    <MomCarePage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cuidados-bebe"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard
                    moduleKey="cuidados_bebe"
                    moduleName="Cuidados del Bebé"
                  >
                    <BabyCarePage />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ejercicios"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard moduleKey="ejercicios" moduleName="Ejercicios para el parto">
                    <Exercises />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/recuerdo"
              element={
                <ProtectedRoute>
                  <SubscriptionGuard moduleKey="recuerdo" moduleName="Libro de recuerdos">
                    <MemoryBook />
                  </SubscriptionGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cuentos"
              element={
                <ProtectedRoute>
                  {/* La biblioteca es abierta: 3 cuentos son gratis y el resto se bloquea por cuento */}
                  <Stories />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cuentos/:slug"
              element={
                <ProtectedRoute>
                  {/* La biblioteca es abierta: 3 cuentos son gratis y el resto se bloquea por cuento */}
                  <Stories />
                </ProtectedRoute>
              }
            />
            <Route
              path="/perfil"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFound />} />
          </Routes>
            </Suspense>
        </ErrorBoundary>
      </AlarmProvider>
    </AuthProvider>
  </BrowserRouter>
    </ThemeProvider>
  );
}
